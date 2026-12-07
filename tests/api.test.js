import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/config/db.js';

after(async () => {
  await prisma.$disconnect();
});

test('GET /api/health reports that the API is running', async () => {
  const response = await request(app)
    .get('/api/health')
    .expect('Content-Type', /json/)
    .expect(200);

  assert.deepEqual(response.body, {
    success: true,
    message: 'Personal Finance API is running',
  });
});

test('auth API validates registration, registers, logs in, and protects profile', async () => {
  const email = `supertest-${randomUUID()}@example.com`;
  const password = 'SupertestPassword123!';

  try {
    const invalidRegistration = await request(app)
      .post('/api/auth/register')
      .send({ email: 'invalid-email', password: 'short', name: '' })
      .expect(400);

    assert.equal(invalidRegistration.body.success, false);

    const registration = await request(app)
      .post('/api/auth/register')
      .send({ email: email.toUpperCase(), password, name: 'Supertest User' })
      .expect(201);

    assert.equal(registration.body.success, true);
    assert.equal(registration.body.data.user.email, email);
    assert.equal('passwordHash' in registration.body.data.user, false);
    assert.equal(typeof registration.body.data.token, 'string');

    await request(app)
      .post('/api/auth/register')
      .send({ email, password, name: 'Supertest User' })
      .expect(409);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);

    assert.equal(login.body.success, true);
    assert.equal(login.body.data.user.email, email);
    assert.equal(typeof login.body.data.token, 'string');

    const profile = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${login.body.data.token}`)
      .expect(200);

    assert.equal(profile.body.data.user.email, email);

    await request(app)
      .get('/api/auth/profile')
      .expect(401);
  } finally {
    await prisma.user.deleteMany({ where: { email } });
  }
});
