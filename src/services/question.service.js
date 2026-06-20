import { prisma } from '../db/prisma.js';
import { getCache } from '../cache/cache.js';
import { config } from '../config/env.js';
import { NotFoundError, ValidationError, AuthError } from '../utils/errors.js';

/**
 * Business logic for questions.
 *
 * Demonstrates a read-through cache: list & detail reads check Redis first,
 * and any write (create/answer/vote-affecting) invalidates the cached keys.
 */
export class QuestionService {
  constructor() {
    this.cache = getCache();
  }

  _listKey(page, limit, tag) {
    return `questions:list:p${page}:l${limit}:t${tag || 'all'}`;
  }
  _detailKey(id) {
    return `questions:detail:${id}`;
  }
  async _invalidate(id) {
    await this.cache.del('questions:list:*');
    if (id) await this.cache.del(this._detailKey(id));
  }

  async list({ page = 1, limit = 10, tag } = {}) {
    page = Math.max(1, parseInt(page, 10) || 1);
    limit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const key = this._listKey(page, limit, tag);

    const cached = await this.cache.get(key);
    if (cached) return { ...cached, cached: true };

    const where = tag ? { tags: { some: { name: tag } } } : {};
    const [items, total] = await Promise.all([
      prisma.question.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          author: { select: { id: true, username: true } },
          tags: { select: { name: true } },
          _count: { select: { answers: true } },
        },
      }),
      prisma.question.count({ where }),
    ]);

    const result = {
      items: items.map(this._shape),
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    };
    await this.cache.set(key, result, config.cacheTtl);
    return { ...result, cached: false };
  }

  async getById(id, { countView = false } = {}) {
    id = parseInt(id, 10);
    if (countView) {
      // View counts are hot, ephemeral writes — perfect for the NoSQL layer.
      await this.cache.incrWithExpiry(`questions:views:${id}`, 86400);
    }

    const cached = await this.cache.get(this._detailKey(id));
    if (cached) return { ...cached, cached: true };

    const q = await prisma.question.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, username: true } },
        tags: { select: { name: true } },
        answers: {
          orderBy: { createdAt: 'asc' },
          include: {
            author: { select: { id: true, username: true } },
            _count: { select: { votes: true } },
          },
        },
      },
    });
    if (!q) throw new NotFoundError('question not found');

    const shaped = this._shapeDetail(q);
    await this.cache.set(this._detailKey(id), shaped, config.cacheTtl);
    return { ...shaped, cached: false };
  }

  async create({ title, body, tags = [] }, user) {
    if (!user) throw new AuthError();
    if (!title || !body) throw new ValidationError('title and body are required');

    const q = await prisma.question.create({
      data: {
        title,
        body,
        authorId: user.id,
        tags: {
          connectOrCreate: tags.map((name) => ({
            where: { name },
            create: { name },
          })),
        },
      },
      include: { author: { select: { id: true, username: true } }, tags: true },
    });
    await this._invalidate();
    return this._shape(q);
  }

  _shape = (q) => ({
    id: q.id,
    title: q.title,
    body: q.body,
    author: q.author,
    tags: (q.tags || []).map((t) => t.name),
    answerCount: q._count?.answers ?? undefined,
    createdAt: q.createdAt,
  });

  _shapeDetail = (q) => ({
    id: q.id,
    title: q.title,
    body: q.body,
    author: q.author,
    tags: q.tags.map((t) => t.name),
    answers: q.answers.map((a) => ({
      id: a.id,
      body: a.body,
      author: a.author,
      votes: a._count?.votes ?? 0,
      createdAt: a.createdAt,
    })),
    createdAt: q.createdAt,
  });
}

export const questionService = new QuestionService();
