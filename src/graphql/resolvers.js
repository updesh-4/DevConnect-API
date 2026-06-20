import { userService } from '../services/user.service.js';
import { questionService } from '../services/question.service.js';
import { answerService } from '../services/answer.service.js';

// Resolvers are thin — they delegate to the same services the REST layer uses,
// so business logic and caching live in exactly one place.
export const resolvers = {
  Query: {
    questions: (_p, args) => questionService.list(args),
    question: (_p, { id }) => questionService.getById(id, { countView: true }),
  },
  Mutation: {
    register: (_p, args) => userService.register(args),
    login: (_p, args) => userService.login(args),
    createQuestion: (_p, args, ctx) => questionService.create(args, ctx.user),
    addAnswer: (_p, args, ctx) => answerService.create(args, ctx.user),
    voteAnswer: (_p, args, ctx) => answerService.vote(args, ctx.user),
  },
};
