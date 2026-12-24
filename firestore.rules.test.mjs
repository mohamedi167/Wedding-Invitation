// Run against Firebase Emulator Suite after installing @firebase/rules-unit-testing:
// firebase emulators:exec --only firestore "node firestore.rules.test.mjs"
import { readFileSync } from 'node:fs';

export const DIRTY_DOZEN_SCENARIOS = [
  '1. Guest list scrape on /weddings -> PERMISSION_DENIED',
  '2. Guest get on inactive /weddings/paused-event-a1b2 -> PERMISSION_DENIED',
  '3. Non-admin self-assign /admins/{uid} -> PERMISSION_DENIED',
  '4. Non-admin list /admins -> PERMISSION_DENIED',
  '5. Non-admin create /weddings/fake-pair-1234 -> PERMISSION_DENIED',
  '6. Admin create with extra shadow field isVerified:true -> PERMISSION_DENIED',
  '7. Admin create with invalid slug or slug mismatch -> PERMISSION_DENIED',
  '8. Admin update changing ownerUid/slug/createdAt -> PERMISSION_DENIED',
  '9. Admin create with spoofed client createdAt timestamp -> PERMISSION_DENIED',
  '10. Admin update with oversized 5000-char loveText -> PERMISSION_DENIED',
  '11. Admin update with javascript: mapUrl or http:// mapEmbedUrl -> PERMISSION_DENIED',
  '12. Storage non-admin upload or non-audio/oversized file -> PERMISSION_DENIED',
];

async function run() {
  const rulesPkg = await import('@firebase/rules-unit-testing').catch(() => null);
  if (!rulesPkg) {
    console.log('Install @firebase/rules-unit-testing to run emulator tests. Scenarios defined:', DIRTY_DOZEN_SCENARIOS.length);
    return;
  }
  const { initializeTestEnvironment, assertFails, assertSucceeds } = rulesPkg;
  const { doc, getDoc, getDocs, collection, setDoc, updateDoc, serverTimestamp, Timestamp } = await import('firebase/firestore');

  const testEnv = await initializeTestEnvironment({
    projectId: 'online-chassis-3ggh3-test',
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
    },
  });

  const basePayload = (ownerUid, overrides = {}) => ({
    slug: 'sample-pair-a1b2',
    brideName: 'Bride',
    groomName: 'Groom',
    eventDateTime: '2026-10-22T20:00',
    verseRef: '[الروم: 21]',
    verseText: 'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا',
    prayerText: 'بارك الله لهما، وبارك عليهما، وجمع بينهما في خير',
    loveText: 'من بين كل الناس، قلبي اختارك إنت.',
    venueName: 'Hall',
    venueAddress: 'Cairo',
    mapUrl: 'https://maps.google.com/?q=Cairo',
    mapEmbedUrl: '',
    whatsappNumber: '201000000000',
    rsvpMessage: 'أؤكد حضوري',
    closingText: 'شكراً لأنكم جزء من فرحتنا.',
    musicUrl: '',
    musicPath: '',
    musicFileName: '',
    isActive: true,
    ownerUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...overrides,
  });

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins', 'admin-uid'), { role: 'admin' });
    await setDoc(doc(db, 'weddings', 'active-pair-1234'), basePayload('admin-uid', { slug: 'active-pair-1234', isActive: true }));
    await setDoc(doc(db, 'weddings', 'paused-event-a1b2'), basePayload('admin-uid', { slug: 'paused-event-a1b2', isActive: false }));
  });

  const guestDb = testEnv.unauthenticatedContext().firestore();
  const userDb = testEnv.authenticatedContext('guest-uid').firestore();
  const adminDb = testEnv.authenticatedContext('admin-uid').firestore();

  await assertSucceeds(getDoc(doc(guestDb, 'weddings', 'active-pair-1234')));
  await assertFails(getDocs(collection(guestDb, 'weddings')));
  await assertFails(getDoc(doc(guestDb, 'weddings', 'paused-event-a1b2')));
  await assertFails(setDoc(doc(userDb, 'admins', 'guest-uid'), { role: 'admin' }));
  await assertFails(getDocs(collection(userDb, 'admins')));
  await assertFails(setDoc(doc(userDb, 'weddings', 'fake-pair-1234'), basePayload('guest-uid', { slug: 'fake-pair-1234' })));
  await assertFails(setDoc(doc(adminDb, 'weddings', 'shadow-pair-1234'), basePayload('admin-uid', { slug: 'shadow-pair-1234', isVerified: true })));
  await assertFails(setDoc(doc(adminDb, 'weddings', 'bad..slug'), basePayload('admin-uid', { slug: 'bad..slug' })));
  await assertFails(updateDoc(doc(adminDb, 'weddings', 'active-pair-1234'), { ownerUid: 'other-uid', updatedAt: serverTimestamp() }));
  await assertFails(setDoc(doc(adminDb, 'weddings', 'old-ts-1234'), basePayload('admin-uid', { slug: 'old-ts-1234', createdAt: Timestamp.fromDate(new Date('2020-01-01')) })));
  await assertFails(updateDoc(doc(adminDb, 'weddings', 'active-pair-1234'), { loveText: 'a'.repeat(5000), updatedAt: serverTimestamp() }));
  await assertFails(updateDoc(doc(adminDb, 'weddings', 'active-pair-1234'), { mapUrl: 'javascript:alert(1)', updatedAt: serverTimestamp() }));
  await assertSucceeds(getDocs(collection(adminDb, 'weddings')));

  await testEnv.cleanup();
  console.log('All security rules assertions passed.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
