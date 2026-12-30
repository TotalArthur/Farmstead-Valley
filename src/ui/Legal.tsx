import type { ReactNode } from 'react';
import type { Legal } from '@/client/ui';

/** Where players can write to. Needed before a public launch. */
const CONTACT = '';
const Reach = ({ to }: { to: string }) => (CONTACT ? <> {to} <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</> : null);

const Terms = () => <>
  <p>These are the rules for playing Farmstead Valley, made by AWD Labs. By playing you agree to them. Last updated 30 December 2026.</p>
  <h3>This is an alpha</h3>
  <p>The game is still being made. Things will change, and now and then something may break. We work hard to keep every farm safe through updates, but we can&apos;t promise the game will always be available.</p>
  <h3>Your account</h3>
  <ul>
    <li>You need a free account to play. Use your own email and keep your password to yourself.</li>
    <li>If you are under 13, ask a parent or guardian before you sign up.</li>
    <li>Pick a farmer name that is kind, and that isn&apos;t your real full name.</li>
  </ul>
  <h3>Playing fair</h3>
  <p>Don&apos;t cheat, use bots, break into other accounts or try to harm the game. We may pause or close an account that does.</p>
  <h3>Coins and gems</h3>
  <p>These are only for fun inside the game. They have no real money value and can&apos;t be swapped for cash. There is nothing to buy right now. If that changes, we will update these terms and ask you first.</p>
  <h3>Adverts</h3>
  <p>There are no adverts yet. We plan to add some to help pay for the game, and we will update these pages before we do.</p>
  <h3>Who owns what</h3>
  <p>The game, its art and its name belong to AWD Labs. You are welcome to share screenshots and videos of your farm.</p>
  <h3>Stopping</h3>
  <p>You can stop at any time and delete your account in Settings.</p>
  <h3>Your legal rights</h3>
  <p>Nothing here takes away rights the law gives you.</p>
  <h3>Changes</h3>
  <p>If we change these terms in a way that matters, you will be asked to agree again.<Reach to="Questions? Write to" /></p>
</>;

const Privacy = () => <>
  <p>Farmstead Valley is made by AWD Labs. We keep as little about you as we can. Last updated 30 December 2026.</p>
  <h3>What we keep</h3>
  <ul>
    <li><b>Your farm.</b> What you have planted, built and earned.</li>
    <li><b>A player number.</b> A random code that links you to your farm.</li>
    <li><b>Your account.</b> Your email address, your farmer name, and when you agreed to the terms. If you use Google, also your name and picture address. Google scrambles passwords and we can&apos;t see them.</li>
    <li><b>Your settings.</b> Choices like volume and less movement stay on your own device. We never see them.</li>
    <li><b>Technical records.</b> Google notes things like your internet address and device type to keep the service safe and working.</li>
  </ul>
  <h3>What we don&apos;t do</h3>
  <p>We don&apos;t sell your details, and other players can&apos;t see your email. There are no adverts or trackers right now.</p>
  <h3>Adverts in future</h3>
  <p>We plan to add adverts later. Before we do, we will update this page to say who shows them and what they can see, and ask you to agree again.</p>
  <h3>Where it lives</h3>
  <p>The game runs on Google Firebase. Farms and farmer names are stored in London. Login details may be handled by Google in other countries, including the United States.</p>
  <h3>How long we keep it</h3>
  <p>Until you delete it. Open Settings and choose Delete my account. Your farm, farmer name and login go straight away. Technical records and any backups clear on their own after that.</p>
  <h3>Children</h3>
  <p>If you are under 13, ask a parent or guardian before you sign up. They can ask us to show or delete what we hold.</p>
  <h3>Your rights</h3>
  <p>You can ask to see, correct or delete what we hold.<Reach to="Write to" /> In the UK you can also complain to the Information Commissioner&apos;s Office at ico.org.uk.</p>
</>;

export const LEGAL: Record<Legal, { title: string; body: ReactNode }> = {
  terms: { title: 'Terms of Use', body: <Terms /> },
  privacy: { title: 'Privacy Policy', body: <Privacy /> },
};
