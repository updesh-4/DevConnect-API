import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('password123', 10);

  const alice = await prisma.user.upsert({
    where: { email: 'alice@dev.com' },
    update: {},
    create: { username: 'alice', email: 'alice@dev.com', password },
  });
  const bob = await prisma.user.upsert({
    where: { email: 'bob@dev.com' },
    update: {},
    create: { username: 'bob', email: 'bob@dev.com', password },
  });

  const q = await prisma.question.create({
    data: {
      title: 'How do I cache GraphQL queries with Redis?',
      body: 'I want to reduce DB load on hot queries. What is a good caching strategy?',
      authorId: alice.id,
      tags: {
        connectOrCreate: ['graphql', 'redis', 'caching'].map((name) => ({
          where: { name }, create: { name },
        })),
      },
      answers: {
        create: [
          { body: 'Use a read-through cache: check Redis first, fall back to DB, then set with a TTL.', authorId: bob.id },
        ],
      },
    },
  });

  console.log('Seeded users (alice/bob, password: password123) and question #' + q.id);
}

main().finally(() => prisma.$disconnect());
