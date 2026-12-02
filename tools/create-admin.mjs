// Creates (or reuses) a Firebase Auth user and marks it as admin in users/{uid}.
// Usage: node create-admin.mjs <email> <password> [name]
import { initAdmin } from './lib.mjs';

async function main() {
  const [email, password, ...nameParts] = process.argv.slice(2);
  if (!email || !password) {
    console.error('Usage: node create-admin.mjs <email> <password> [name]');
    process.exit(2);
  }
  if (password.length < 6) {
    console.error('Password must be at least 6 characters (Firebase Auth rule).');
    process.exit(2);
  }
  const name = nameParts.join(' ').trim() || 'Admin';

  const { db, auth, FieldValue } = await initAdmin();

  let user;
  try {
    user = await auth.getUserByEmail(email);
    user = await auth.updateUser(user.uid, { password, displayName: name, emailVerified: true });
    console.log(`Reused existing Auth user ${user.uid} and updated the password`);
  } catch (err) {
    if (err.code !== 'auth/user-not-found') throw err;
    user = await auth.createUser({ email, password, displayName: name, emailVerified: true });
    console.log(`Created Auth user ${user.uid}`);
  }

  const ref = db.collection('users').doc(user.uid);
  const snap = await ref.get();
  const data = {
    uid: user.uid,
    name,
    email,
    role: 'admin',
    dealerStatus: 'none',
    referralCode: 'ADMIN0',
  };
  if (!snap.exists) data.createdAt = FieldValue.serverTimestamp(); // keep the original on re-runs
  await ref.set(data, { merge: true });
  console.log(`users/${user.uid} is now role=admin. Sign in to the admin panel with ${email}`);
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
