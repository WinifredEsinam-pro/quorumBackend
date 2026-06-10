const Joi = require('joi');

const multipleVotesSchema = Joi.object({
  votes: Joi.array().items(
    Joi.object({
      nomineeId: Joi.string().required(),
      metadata: Joi.object(),
    })
  ).min(1).max(50).required(),
});

module.exports = {
  multipleVotesSchema,
};