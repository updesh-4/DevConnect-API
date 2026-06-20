import gql from 'graphql-tag';

export const typeDefs = gql`
  type User {
    id: Int!
    username: String!
    email: String
    createdAt: String
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Answer {
    id: Int!
    body: String!
    author: User!
    votes: Int!
    createdAt: String!
  }

  type Question {
    id: Int!
    title: String!
    body: String!
    author: User!
    tags: [String!]!
    answers: [Answer!]
    answerCount: Int
    createdAt: String!
  }

  type QuestionPage {
    items: [Question!]!
    page: Int!
    limit: Int!
    total: Int!
    pages: Int!
    cached: Boolean
  }

  type VoteResult {
    answerId: Int!
    score: Int!
  }

  type Query {
    questions(page: Int, limit: Int, tag: String): QuestionPage!
    question(id: Int!): Question!
  }

  type Mutation {
    register(username: String!, email: String!, password: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    createQuestion(title: String!, body: String!, tags: [String!]): Question!
    addAnswer(questionId: Int!, body: String!): Answer!
    voteAnswer(answerId: Int!, value: Int!): VoteResult!
  }
`;
