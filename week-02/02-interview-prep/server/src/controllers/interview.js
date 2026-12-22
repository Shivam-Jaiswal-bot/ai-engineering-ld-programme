import { NotFoundError, ValidationError } from "../errors.js";
import { requireObjectId } from "../lib/validate.js";
import AnswerReview, { MAX_ANSWER, MAX_QUESTION } from "../models/AnswerReview.js";
import InterviewProfile, { EXPERIENCE_LEVELS } from "../models/InterviewProfile.js";
import PracticeSet from "../models/PracticeSet.js";
import { RUBRIC_TYPES } from "../prompts/evaluator.prompt.js";

function requireText(value, field, max) {
  if (typeof value !== "string" || !value.trim()) throw new ValidationError(`${field} is required`, [field]);
  if (value.trim().length > max) throw new ValidationError(`${field} must be at most ${max} characters`, [field]);
  return value.trim();
}

async function loadProfile(profileId) {
  const profile = await InterviewProfile.findById(requireObjectId(profileId, "profileId")).lean();
  if (!profile) throw new NotFoundError("Interview profile not found");
  return profile;
}

export function createInterviewController({ services }) {
  return {
    async createProfile(req, res) {
      const { role, experienceLevel, topics } = req.body ?? {};
      if (!EXPERIENCE_LEVELS.includes(experienceLevel)) {
        throw new ValidationError(`experienceLevel must be one of ${EXPERIENCE_LEVELS.join(", ")}`, ["experienceLevel"]);
      }
      if (!Array.isArray(topics) || topics.some((t) => typeof t !== "string")) {
        throw new ValidationError("topics must be an array of strings", ["topics"]);
      }
      const profile = await InterviewProfile.create({ role, experienceLevel, topics }); // schema validates the rest
      res.status(201).json(profile);
    },

    async listProfiles(_req, res) {
      res.json(await InterviewProfile.find().sort({ createdAt: -1 }).lean());
    },

    async generatePractice(req, res) {
      const { profileId, questionCount } = req.body ?? {};
      // Deterministic checks first: no model call for bad input or missing records.
      if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 10) {
        throw new ValidationError("questionCount must be an integer from 1 to 10", ["questionCount"]);
      }
      const profile = await loadProfile(profileId);
      const questionsText = await services.generateQuestions(profile, questionCount); // 502 on failure/empty
      const set = await PracticeSet.create({ profileId: profile._id, questionCount, questionsText });
      res.status(201).json(set);
    },

    async reviewAnswer(req, res) {
      const body = req.body ?? {};
      const question = requireText(body.question, "question", MAX_QUESTION);
      const answer = requireText(body.answer, "answer", MAX_ANSWER);
      const rubric = body.rubric ?? "conceptual";
      if (!RUBRIC_TYPES.includes(rubric)) throw new ValidationError(`rubric must be one of ${RUBRIC_TYPES.join(", ")}`, ["rubric"]);
      const profile = await loadProfile(body.profileId);
      const feedback = await services.evaluateAnswer(profile, question, answer, rubric);
      const review = await AnswerReview.create({ profileId: profile._id, question, answer, rubric, feedback });
      res.status(201).json(review);
    },

    async listReviews(req, res) {
      const profile = await loadProfile(req.params.id);
      res.json(await AnswerReview.find({ profileId: profile._id }).sort({ createdAt: -1, _id: -1 }).lean());
    },

    async listPracticeSets(req, res) {
      const profile = await loadProfile(req.params.id);
      res.json(await PracticeSet.find({ profileId: profile._id }).sort({ createdAt: -1, _id: -1 }).lean());
    },
  };
}
