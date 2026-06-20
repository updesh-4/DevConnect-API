import { Router } from 'express';
import { userService } from '../services/user.service.js';
import { questionService } from '../services/question.service.js';
import { answerService } from '../services/answer.service.js';
import { requireAuth, asyncHandler } from './middleware.js';

export const router = Router();

// --- Auth ---
router.post('/auth/register', asyncHandler(async (req, res) => {
  res.status(201).json(await userService.register(req.body));
}));

router.post('/auth/login', asyncHandler(async (req, res) => {
  res.json(await userService.login(req.body));
}));

// --- Questions ---
router.get('/questions', asyncHandler(async (req, res) => {
  const { page, limit, tag } = req.query;
  res.json(await questionService.list({ page, limit, tag }));
}));

router.get('/questions/:id', asyncHandler(async (req, res) => {
  res.json(await questionService.getById(req.params.id, { countView: true }));
}));

router.post('/questions', requireAuth, asyncHandler(async (req, res) => {
  res.status(201).json(await questionService.create(req.body, req.user));
}));

// --- Answers & votes ---
router.post('/questions/:id/answers', requireAuth, asyncHandler(async (req, res) => {
  const answer = await answerService.create(
    { questionId: req.params.id, body: req.body.body },
    req.user
  );
  res.status(201).json(answer);
}));

router.post('/answers/:id/vote', requireAuth, asyncHandler(async (req, res) => {
  const result = await answerService.vote(
    { answerId: req.params.id, value: req.body.value },
    req.user
  );
  res.json(result);
}));
