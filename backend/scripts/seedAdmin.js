const readline = require('readline');
const bcrypt = require('bcrypt');
const { validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const { recordAudit } = require('../services/auditService');

const SALT_ROUNDS = 12;

function parseCliArgs(argv = []) {
  const parsed = {};
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eqIndex = arg.indexOf('=');
    if (eqIndex === -1) continue;
    const key = arg.slice(2, eqIndex).trim();
    const val = arg.slice(eqIndex + 1).trim();
    if (key) parsed[key] = val;
  }
  return parsed;
}

function askQuestion(rl, promptText) {
  return new Promise((resolve) => {
    rl.question(promptText, (answer) => resolve(answer));
  });
}

function askHiddenPassword(promptText) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(promptText);

    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      const rl = readline.createInterface({ input: stdin, output: stdout });
      rl.question('', (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }

    let password = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    const onData = (chunk) => {
      const str = String(chunk);
      // Ignore terminal escape sequences (e.g. arrow keys) so they are never appended to passwords
      if (str.startsWith('\u001b')) {
        return;
      }

      for (const ch of str) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          stdout.write('\n');
          resolve(password);
          return;
        }
        if (ch === '\u0003') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          stdout.write('\n');
          process.exit(1);
        }
        if (ch === '\u007f' || ch === '\b') {
          if (password.length > 0) {
            password = password.slice(0, -1);
            stdout.write('\b \b');
          }
        } else if (ch >= ' ') {
          password += ch;
          stdout.write('*');
        }
      }
    };

    stdin.on('data', onData);
  });
}

function validateAdminInput({ name, email, password }) {
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    throw new Error('Admin name must be at least 2 characters.');
  }
  if (!email || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim())) {
    throw new Error('A valid Admin email address is required.');
  }
  if (
    !password ||
    typeof password !== 'string' ||
    password.length < 8 ||
    !/[A-Za-z]/.test(password) ||
    !/\d/.test(password)
  ) {
    throw new Error(
      'Admin password must be at least 8 characters and include both letters and numbers.'
    );
  }
}

async function resolveAdminCredentials(overrides = {}) {
  const cli = parseCliArgs(process.argv.slice(2));
  let name = (overrides.name || cli.name || process.env.ADMIN_NAME || 'RentRelay Admin').trim();
  let email = (overrides.email || cli.email || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  let password = overrides.password || process.env.ADMIN_PASSWORD || '';
  let phone = (overrides.phone || cli.phone || process.env.ADMIN_PHONE || '9000000000').trim();

  if ((!email || !password) && process.stdin.isTTY) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      if (!email) {
        const enteredEmail = await askQuestion(rl, 'Enter Admin Email (e.g. admin@rentrelay.local): ');
        email = enteredEmail.trim().toLowerCase();
      }
      if (!overrides.name && !cli.name && !process.env.ADMIN_NAME) {
        const enteredName = await askQuestion(rl, 'Enter Admin Name [RentRelay Admin]: ');
        if (enteredName.trim()) name = enteredName.trim();
      }
    } finally {
      rl.close();
    }

    if (!password) {
      password = (await askHiddenPassword('Enter Admin Password (min 8 chars, letters + numbers): ')).trim();
      const confirmPassword = (await askHiddenPassword('Confirm Admin Password: ')).trim();
      if (password !== confirmPassword) {
        throw new Error('Admin passwords did not match. Please try again.');
      }
    }
  }

  validateAdminInput({ name, email, password });

  return { name, email, password, phone };
}

/**
 * Create a new administrator account or safely preserve an existing one.
 * Never logs plaintext passwords or password hashes.
 */
async function createOrVerifyAdmin({ name, email, password, phone = '9000000000' }) {
  validateAdminInput({ name, email, password });
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error(`Cannot promote non-admin user (${normalizedEmail}) via admin provisioning.`);
    }
    return { created: false, skipped: true, user: existing };
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const admin = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    phone: String(phone || '').trim(),
    role: 'admin',
    accountStatus: 'active',
  });

  await recordAudit({
    userId: admin._id,
    action: 'ADMIN_SEEDED',
    entityType: 'User',
    entityId: admin._id,
    description: `Controlled admin account provisioned for ${admin.email}.`,
  });

  return { created: true, skipped: false, user: admin };
}

async function seedAdmin({ closeConnection = true, ...overrides } = {}) {
  try {
    validateEnv({ requireDb: true });
    await connectDB();

    const credentials = await resolveAdminCredentials(overrides);
    const result = await createOrVerifyAdmin(credentials);

    if (result.skipped) {
      console.log(`[SeedAdmin] Admin account already exists (preserved): ${result.user.email}`);
    } else {
      console.log(`[SeedAdmin] Created administrator account: ${result.user.email}`);
    }
    return result.user;
  } finally {
    if (closeConnection) {
      await disconnectDB();
    }
  }
}

if (require.main === module) {
  seedAdmin().catch((err) => {
    console.error('[SeedAdmin] Failed:', err.message);
    process.exit(1);
  });
}

module.exports = {
  seedAdmin,
  createOrVerifyAdmin,
  validateAdminInput,
  parseCliArgs,
};
