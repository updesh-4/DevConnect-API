import { prisma } from '../db/prisma.js';
import { getCache } from '../cache/cache.js';
import { NotFoundError, ValidationError, AuthError } from '../utils/errors.js';

/** Business logic for answers and votes. */
export class AnswerService {
  constructor() {
    this.cache = getCache();
  }

  async create({ questionId, body }, user) {
    if (!user) throw new AuthError();
    if (!body) throw new ValidationError('body is required');
    questionId = parseInt(questionId, 10);

    const question = await prisma.question.findUnique({ where: { id: questionId } });
    if (!question) throw new NotFoundError('question not found');

    const answer = await prisma.answer.create({
      data: { body, questionId, authorId: user.id },
      include: { author: { select: { id: true, username: true } } },
    });
    // Invalidate the parent question's cached detail + lists.
    await this.cache.del(`questions:detail:${questionId}`);
    await this.cache.del('questions:list:*');
    return { id: answer.id, body: answer.body, author: answer.author, votes: 0, createdAt: answer.createdAt };
  }

  /** Upsert a vote (+1 / -1) and return the answer's new score. */
  async vote({ answerId, value }, user) {
    if (!user) throw new AuthError();
    answerId = parseInt(answerId, 10);
    value = value >= 0 ? 1 : -1;

    const answer = await prisma.answer.findUnique({ where: { id: answerId } });
    if (!answer) throw new NotFoundError('answer not found');

    await prisma.vote.upsert({
      where: { userId_answerId: { userId: user.id, answerId } },
      update: { value },
      create: { value, userId: user.id, answerId },
    });

    const agg = await prisma.vote.aggregate({ where: { answerId }, _sum: { value: true } });
    await this.cache.del(`questions:detail:${answer.questionId}`);
    return { answerId, score: agg._sum.value || 0 };
  }
}

export const answerService = new AnswerService();
