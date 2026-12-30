import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy | Farmstead Valley' };
/** Where players can write to about their data. Needed before a public launch. */
const CONTACT = '';

export default function Privacy() {
  return (
    <main className="page"><article>
      <h1>Privacy</h1>
      <p>Farmstead Valley is made by AWD Labs. We keep as little about you as we can. Last updated 30 December 2026.</p>
      <h2>What we keep</h2>
      <ul>
        <li><b>Your farm.</b> What you have planted, built and earned, and when you last played.</li>
        <li><b>A player number.</b> A random code that links you to your farm. Guests have only this.</li>
        <li><b>Your login, if you add one.</b> Your email address, and your name and picture address if you use Google. Passwords are scrambled by Google and we can&apos;t see them.</li>
        <li><b>Technical records.</b> Google notes things like your internet address and device type to keep the service safe and working.</li>
      </ul>
      <h2>What we don&apos;t do</h2>
      <p>There are no adverts and no advertising trackers. We don&apos;t sell your details, and other players can&apos;t see them.</p>
      <h2>Where it lives</h2>
      <p>The game runs on Google Firebase. Farms are stored in London. Login details may be handled by Google in other countries, including the United States.</p>
      <h2>How long we keep it</h2>
      <p>Until you delete it. Open Settings in the game and choose Delete my account, or Delete my farm if you are a guest. Your farm and login go straight away. Technical records and any backups clear on their own after that.</p>
      <h2>Children</h2>
      <p>You can play as a guest without giving us any personal details. If you are under 13, ask a parent or guardian before adding a login.</p>
      <h2>Your rights</h2>
      <p>You can ask to see, correct or delete what we hold.{CONTACT && <> Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</>} In the UK you can also complain to the Information Commissioner&apos;s Office at ico.org.uk.</p>
      <p><a href="/">Back to the farm</a></p>
    </article></main>
  );
}
