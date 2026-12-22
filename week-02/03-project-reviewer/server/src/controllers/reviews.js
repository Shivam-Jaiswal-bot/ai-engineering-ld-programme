import { ConflictError, NotFoundError, ValidationError } from "../errors.js";
import { requireObjectId } from "../lib/validate.js";
import Review, { MAX_FEEDBACK } from "../models/Review.js";
import Rubric from "../models/Rubric.js";
import Submission from "../models/Submission.js";

function optionalString(value, field) {
  if (value !== undefined && typeof value !== "string") throw new ValidationError(`${field} must be text`, [field]);
  return value;
}

export function createReviewController({ reviewer }) {
  return {
    async createRubric(req, res) {
      const { title, criteria, assignmentInstructions } = req.body ?? {};
      if (!Array.isArray(criteria) || criteria.length === 0) {
        throw new ValidationError("criteria must be a non-empty array of { name, description }", ["criteria"]);
      }
      res.status(201).json(await Rubric.create({ title, criteria, assignmentInstructions }));
    },

    async listRubrics(_req, res) {
      res.json(await Rubric.find().sort({ createdAt: -1 }).lean());
    },

    async createSubmission(req, res) {
      const body = req.body ?? {};
      const rubricId = requireObjectId(body.rubricId, "rubricId");
      for (const f of ["projectName", "summary", "codeExcerpt"]) optionalString(body[f], f);
      if (!(await Rubric.exists({ _id: rubricId }))) throw new NotFoundError("Rubric not found");
      const submission = await Submission.create({
        rubricId,
        projectName: body.projectName,
        summary: body.summary,
        codeExcerpt: body.codeExcerpt ?? "",
        // status is server-controlled: a new submission is always pending
      });
      res.status(201).json(submission);
    },

    async listSubmissions(_req, res) {
      res.json(await Submission.find().populate("rubricId", "title").sort({ createdAt: -1 }).lean());
    },

    async generateDraft(req, res) {
      const submission = await Submission.findById(requireObjectId(req.params.id, "id")).lean();
      if (!submission) throw new NotFoundError("Submission not found");
      const rubric = await Rubric.findById(submission.rubricId).lean();
      if (!rubric) throw new NotFoundError("Rubric for this submission not found");
      const { draftFeedback, flags } = await reviewer.draft(rubric, submission); // 502 → no review created
      // Drafts are never auto-approved; a second draft never touches an approved review.
      const review = await Review.create({ submissionId: submission._id, draftFeedback, flags, status: "draft" });
      res.status(201).json(review);
    },

    async listReviews(req, res) {
      const id = requireObjectId(req.params.id, "id");
      if (!(await Submission.exists({ _id: id }))) throw new NotFoundError("Submission not found");
      res.json(await Review.find({ submissionId: id }).sort({ createdAt: -1, _id: -1 }).lean());
    },

    async approve(req, res) {
      const id = requireObjectId(req.params.id, "id");
      const finalFeedback = req.body?.finalFeedback;
      if (typeof finalFeedback !== "string" || !finalFeedback.trim()) {
        throw new ValidationError("finalFeedback must be non-empty text", ["finalFeedback"]);
      }
      if (finalFeedback.trim().length > MAX_FEEDBACK) {
        throw new ValidationError(`finalFeedback must be at most ${MAX_FEEDBACK} characters`, ["finalFeedback"]);
      }

      let review;
      try {
        // Atomic state transition: only a DRAFT can become approved, so two
        // concurrent approvals cannot both succeed.
        review = await Review.findOneAndUpdate(
          { _id: id, status: "draft" },
          { $set: { status: "approved", finalFeedback: finalFeedback.trim(), approvedAt: new Date() } },
          { returnDocument: "after", runValidators: true },
        );
      } catch (error) {
        if (error?.code === 11000) throw new ConflictError("This submission already has an approved review.");
        throw error;
      }
      if (!review) {
        if (await Review.exists({ _id: id })) throw new ConflictError("This review is already approved.");
        throw new NotFoundError("Review not found");
      }
      // Two separate writes (not a transaction): if this one fails the review is
      // approved but the submission still says pending; re-approving returns 409
      // and the list endpoint shows the approved review, so the state is recoverable.
      await Submission.updateOne({ _id: review.submissionId }, { $set: { status: "reviewed" } });
      res.json(review);
    },
  };
}
