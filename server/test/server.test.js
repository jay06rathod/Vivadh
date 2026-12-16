const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
process.env.RESEND_API_KEY = process.env.RESEND_API_KEY || 're_test_key';
process.env.GROQ_API_KEY = process.env.GROQ_API_KEY || 'gsk_test_key';

const User = require('../models/User');
const Debate = require('../models/Debate');
const { protect } = require('../middleware/authMiddleware');
const authController = require('../controllers/authController');
const debateController = require('../controllers/debateController');

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    headers: {},
    headersSent: false,
    writableEnded: false,
    setHeader(k, v) { this.headers[k] = v; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
    write() { this.headersSent = true; },
    end() { this.writableEnded = true; },
  };
  return res;
};

test('protect middleware rejects missing token, bad token, and deleted user', async () => {
  const originalFindById = User.findById;
  try {
    let nextCalled = false;
    const resNoToken = createMockRes();
    await protect({ headers: {} }, resNoToken, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(resNoToken.statusCode, 401);

    const resBadToken = createMockRes();
    await protect({ headers: { authorization: 'Bearer invalid.jwt.token' } }, resBadToken, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(resBadToken.statusCode, 401);

    User.findById = () => ({ select: async () => null });
    const validToken = jwt.sign({ id: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET);
    const resDeletedUser = createMockRes();
    await protect({ headers: { authorization: `Bearer ${validToken}` } }, resDeletedUser, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(resDeletedUser.statusCode, 401);

    const fakeUser = { _id: '507f1f77bcf86cd799439011', username: 'jay' };
    User.findById = () => ({ select: async () => fakeUser });
    const reqActive = { headers: { authorization: `Bearer ${validToken}` } };
    const resActive = createMockRes();
    await protect(reqActive, resActive, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.deepEqual(reqActive.user, fakeUser);
  } finally {
    User.findById = originalFindById;
  }
});

test('authController handles duplicate email/username, OTP validation, and Google-only login', async () => {
  const originalFindOne = User.findOne;
  try {
    User.findOne = async (query) => {
      if (query.email) return { _id: 'u1', isVerified: true };
      return null;
    };
    const resDupEmail = createMockRes();
    await authController.register({ body: { username: 'jay', email: 'jay@example.com', password: 'password123' } }, resDupEmail);
    assert.equal(resDupEmail.statusCode, 400);
    assert.equal(resDupEmail.body.message, 'Email already in use');

    User.findOne = async (query) => {
      if (query.email) return null;
      if (query.username) return { _id: 'other-user' };
      return null;
    };
    const resDupUser = createMockRes();
    await authController.register({ body: { username: 'jay', email: 'new@example.com', password: 'password123' } }, resDupUser);
    assert.equal(resDupUser.statusCode, 400);
    assert.equal(resDupUser.body.message, 'Username already in use');

    User.findOne = async () => ({
      _id: 'u1',
      isVerified: false,
      otp: '123456',
      otpExpiry: new Date(Date.now() - 1000),
    });
    const resExpiredOtp = createMockRes();
    await authController.verifyOTP({ body: { email: 'jay@example.com', otp: '123456' } }, resExpiredOtp);
    assert.equal(resExpiredOtp.statusCode, 400);
    assert.equal(resExpiredOtp.body.message, 'OTP expired');

    User.findOne = async () => ({ _id: 'u1', isVerified: true, password: null });
    const resGoogleOnly = createMockRes();
    await authController.login({ body: { email: 'jay@example.com', password: 'password123' } }, resGoogleOnly);
    assert.equal(resGoogleOnly.statusCode, 400);
    assert.equal(resGoogleOnly.body.message, 'Please sign in with Google');

    const resMissingIdToken = createMockRes();
    await authController.googleAuth({ body: {} }, resMissingIdToken);
    assert.equal(resMissingIdToken.statusCode, 400);
  } finally {
    User.findOne = originalFindOne;
  }
});

test('debateController validates inputs and enforces ownership across :id endpoints', async () => {
  const originalFindById = Debate.findById;
  try {
    const resBadTopic = createMockRes();
    await debateController.startDebate({ body: { topic: 'x', rounds: 3 }, user: { _id: 'u1' } }, resBadTopic);
    assert.equal(resBadTopic.statusCode, 400);

    const resBadRounds = createMockRes();
    await debateController.startDebate({ body: { topic: 'AI governance', rounds: 15 }, user: { _id: 'u1' } }, resBadRounds);
    assert.equal(resBadRounds.statusCode, 400);

    const resBadTone = createMockRes();
    await debateController.startDebate({ body: { topic: 'AI governance', rounds: 3, tone: 'invalid' }, user: { _id: 'u1' } }, resBadTone);
    assert.equal(resBadTone.statusCode, 400);

    const resEmptyMod = createMockRes();
    await debateController.addModeratorMessage({ params: { id: '507f1f77bcf86cd799439012' }, body: { content: '  ', roundNumber: 1 }, user: { _id: 'u1' } }, resEmptyMod);
    assert.equal(resEmptyMod.statusCode, 400);

    Debate.findById = async () => ({ _id: '507f1f77bcf86cd799439012', user: '507f1f77bcf86cd799439099' });
    const caller = { _id: '507f1f77bcf86cd799439011' };

    const handlers = [
      () => debateController.runRound({ params: { id: 'bad-id' }, body: { round: 1 }, user: caller }, createMockRes()),
      () => debateController.getDebateById({ params: { id: 'bad-id' }, user: caller }, createMockRes()),
    ];
    for (const run of handlers) {
      const r = createMockRes();
      await (run.toString().includes('runRound')
        ? debateController.runRound({ params: { id: 'bad-id' }, body: { round: 1 }, user: caller }, r)
        : debateController.getDebateById({ params: { id: 'bad-id' }, user: caller }, r));
      assert.equal(r.statusCode, 404);
    }

    const rRound = createMockRes();
    await debateController.runRound({ params: { id: '507f1f77bcf86cd799439012' }, body: { round: 1 }, user: caller }, rRound);
    assert.equal(rRound.statusCode, 403);
    assert.equal(rRound.headers['Content-Type'], undefined);

    const rMod = createMockRes();
    await debateController.addModeratorMessage({ params: { id: '507f1f77bcf86cd799439012' }, body: { content: 'Challenge this', roundNumber: 1 }, user: caller }, rMod);
    assert.equal(rMod.statusCode, 403);

    const rRename = createMockRes();
    await debateController.renameDebate({ params: { id: '507f1f77bcf86cd799439012' }, body: { title: 'New' }, user: caller }, rRename);
    assert.equal(rRename.statusCode, 403);

    const rDelete = createMockRes();
    await debateController.deleteDebate({ params: { id: '507f1f77bcf86cd799439012' }, user: caller }, rDelete);
    assert.equal(rDelete.statusCode, 403);

    const rPin = createMockRes();
    await debateController.togglePin({ params: { id: '507f1f77bcf86cd799439012' }, user: caller }, rPin);
    assert.equal(rPin.statusCode, 403);

    const rShare = createMockRes();
    await debateController.shareDebate({ params: { id: '507f1f77bcf86cd799439012' }, user: caller }, rShare);
    assert.equal(rShare.statusCode, 403);

    // Completed debates reject new rounds and moderator messages
    Debate.findById = async () => ({ _id: '507f1f77bcf86cd799439012', user: caller._id, status: 'completed', messages: [] });
    const rClosedRound = createMockRes();
    await debateController.runRound({ params: { id: '507f1f77bcf86cd799439012' }, body: { round: 2 }, user: caller }, rClosedRound);
    assert.equal(rClosedRound.statusCode, 400);

    const rClosedMod = createMockRes();
    await debateController.addModeratorMessage({ params: { id: '507f1f77bcf86cd799439012' }, body: { content: 'hi', roundNumber: 2 }, user: caller }, rClosedMod);
    assert.equal(rClosedMod.statusCode, 400);

    // renameDebate rejects empty/non-string titles
    const rBadTitle = createMockRes();
    await debateController.renameDebate({ params: { id: '507f1f77bcf86cd799439012' }, body: { title: '   ' }, user: caller }, rBadTitle);
    assert.equal(rBadTitle.statusCode, 400);

    // runRound skips models that already completed that round without duplicating
    let saved = false;
    Debate.findById = async () => ({
      _id: '507f1f77bcf86cd799439012',
      user: caller._id,
      status: 'ongoing',
      roles: { llama: 'proposition', gemma: 'opposition' },
      messages: [
        { modelId: 'llama', role: 'proposition', content: 'already argued', round: 1 },
        { modelId: 'gemma', role: 'opposition', content: 'already countered', round: 1 },
      ],
      save: async () => { saved = true; },
    });
    const rRetry = createMockRes();
    rRetry.on = () => {};
    await debateController.runRound({ params: { id: '507f1f77bcf86cd799439012' }, body: { round: 1 }, user: caller }, rRetry);
    assert.equal(rRetry.writableEnded, true);
    assert.equal(saved, false);
  } finally {
    Debate.findById = originalFindById;
  }
});

test('Debate schema defines history and shareId indexes and classic mode default', () => {
  const indexes = Debate.schema.indexes();
  assert.ok(indexes.some(([fields]) => fields.user === 1 && fields.pinned === -1 && fields.createdAt === -1));
  assert.ok(indexes.some(([fields, opts]) => fields.shareId === 1 && opts.sparse === true));
  assert.equal(Debate.schema.path('mode').options.default, 'classic');
});

test('Internet Chaos validates mode and personality selections and preserves classic defaults', async () => {
  const { VALID_PERSONALITY_IDS } = require('../config/personalities');
  assert.equal(VALID_PERSONALITY_IDS.length, 13);
  assert.ok(VALID_PERSONALITY_IDS.includes('chronically-online'));

  const rBadMode = createMockRes();
  await debateController.startDebate(
    { body: { topic: 'Pineapple on pizza', rounds: 3, mode: 'invalid-mode' }, user: { _id: 'u1' } },
    rBadMode
  );
  assert.equal(rBadMode.statusCode, 400);

  const rBadPers = createMockRes();
  await debateController.startDebate(
    {
      body: {
        topic: 'Pineapple on pizza',
        rounds: 3,
        mode: 'chaos',
        personalities: { llama: 'made-up-persona' },
      },
      user: { _id: 'u1' },
    },
    rBadPers
  );
  assert.equal(rBadPers.statusCode, 400);

  const origCreate = Debate.create;
  try {
    let createdDoc = null;
    Debate.create = async (doc) => {
      createdDoc = doc;
      return { _id: 'debate-chaos-1' };
    };
    const rOk = createMockRes();
    await debateController.startDebate(
      {
        body: {
          topic: 'Pineapple on pizza',
          rounds: 3,
          mode: 'chaos',
          roles: { llama: 'proposition', gemma: 'opposition', deepseek: 'pragmatist' },
          personalities: {
            llama: 'twitter-ragebaiter',
            gemma: 'baited-guy',
            deepseek: 'chronically-online',
            extra: 'ignored',
          },
        },
        user: { _id: 'u1' },
      },
      rOk
    );
    assert.equal(rOk.statusCode, 201);
    assert.equal(createdDoc.mode, 'chaos');
    assert.deepEqual(createdDoc.personalities, {
      llama: 'twitter-ragebaiter',
      gemma: 'baited-guy',
      deepseek: 'chronically-online',
    });
  } finally {
    Debate.create = origCreate;
  }

  // Chronically Online triggers only fire when 67, 115, or Manchester United appear
  assert.equal(debateController.getChronicallyOnlineTriggers('Normal debate about coffee vs tea.'), '');
  assert.equal(debateController.getChronicallyOnlineTriggers('Score was 670 and 1150.'), '');
  assert.match(debateController.getChronicallyOnlineTriggers('Wait, there were 67 people there!'), /6-7 joke/);
  assert.match(debateController.getChronicallyOnlineTriggers('Remember the 115 figure.'), /115 charges/);
  assert.match(debateController.getChronicallyOnlineTriggers('Even Manchester United plays better.'), /Manchester United/);
});
