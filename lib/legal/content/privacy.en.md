## Who is responsible for your data

The publisher of the site, {{publisher.name}}, whose registered office is at {{publisher.address}}, is responsible for the processing of personal data described here. This policy covers the game and your player account. If you only entered the contest with your e-mail address, read the [contest privacy policy](/en/legal/contest-privacy) instead.

Together with the [terms of use](/en/legal/terms), it forms a single version: when either text changes, the acceptance screen is shown to you again the next time you sign in.

## The data we collect

We only collect the data the game needs.

- **Your player account**: if you sign up by e-mail, your e-mail address and your password, which we only keep as an encrypted hash. If you choose Google or Discord, the identity that provider sends us: when the account is created, we take your e-mail address, your name and your avatar once, and we do not update them afterwards.
- **Your player profile**: your display name, your bio, your banner, the address of your avatar, your language and your choice to make your profile public or private. A profile is public until you make it private. Your banner is a file kept in a storage space that anyone can read.
- **Your game data**: your binder, the cards in your profile showcase, your coin ledger (every movement of coins, append-only), the record of each booster opening (the cards obtained and the seed of the draw) and the slots of your booster shop.
- **Your referral**: if you enter another player's referral code when you sign up, we keep the link between you (the referred player) and that player (the referrer). The code you enter is only used to create this link; with no code, or an unknown code, no link is created. At the referred player's first booster opening, we record the date the referral coins are paid, written to the coin ledger of the referred player and to that of the referrer.
- **Your advantage codes**: if you enter an advantage code when you sign up or on your profile, we keep the activation (which code, when). The advantage is added at once: coins in the coin ledger, or cards in your binder. An unknown, inactive or already used-up code is not recorded.
- **Your salon messages**: the messages you send in the site's salon, with your display name and your avatar of that day, and the announcement of a mythic card you obtained by opening a booster (the card, your display name and your avatar). The salon is public: any visitor reads it. It only keeps the last 24 hours: after that, messages and announcements are hidden, then deleted from the database.
- **Technical traces**: see below.

We do not measure the audience of the site, we show no advertising and we set no marketing tracker.

## Why we use it

- **Create and run your player account and the game**: sign you in, show your player profile, work out your coins, open boosters and store your cards in your binder. This processing rests on the performance of the contract you accept when you sign up (the terms of use).
- **Keep the referral**: keep the link between a referrer and the player they referred, to apply the referral you chose by entering a code. This processing rests on the performance of the contract.
- **Run the salon**: show the salon's messages and announcements to visitors, for 24 hours. This processing rests on the performance of the contract.
- **Protect the site**: limit repeated sign-in or opening attempts, detect errors and abuse. This processing rests on our legitimate interest in keeping the service safe and available.

## What other players see

If your profile is public, any visitor sees your display name, your palier tag if you chose one, your bio, your banner, your showcase cards and your binder. Your e-mail address is never shown to other players. Your referral is shown to nobody: not the referrer to the referred player, not the reverse, and not other visitors; a referrer only sees how many of the players they referred are waiting for their reward and how many received it, without knowing who they are. If you make your profile private, only you can see these items.

The avatar taken from Google or Discord is shown in the header of the site: your browser loads it through our site, using an image resizing service (`/_next/image`).

## Who has access

The {{publisher.name}} team has access, according to its team role:

- a super administrator and a moderator see your e-mail address in the registry of registered accounts; a viewer only sees it masked;
- when a super administrator adds coins to a player account, we keep the reason entered and the author of the addition.

We use processors, who handle your data on our behalf and on our instructions:

- **Supabase**: authentication and database, where all the data above is kept;
- **Vercel**: hosting of the site and of its technical traces;
- **E-mail provider**: {{publisher.emailProvider}}, which sends the e-mails the game needs, such as the confirmation link of your sign-up.

Google and Discord are not our processors. They are identity providers that you choose: they apply their own privacy policies to your sign-in with them.

## Transfers outside the European Union

Your data is hosted in the following regions: {{publisher.dataRegion}}. Supabase and Vercel are American companies, and some of their processing may take place outside the European Union. In that case, the transfer falls under the framework set by the General Data Protection Regulation (GDPR) for transfers outside the European Union; you can read these providers’ documentation for the details of their commitments.

## Technical traces and abuse limiting

To limit abuse, we count sign-in, sign-up and booster opening attempts. These counters live in memory for a few moments and are never stored. For sign-in and sign-up attempts, they use your IP address; sign-up is also limited per e-mail address (normalized), and booster opening per account.

When an error occurs, the server writes a line in the technical traces of Vercel; some of them mention the identifier of your player account. They are used only for security and troubleshooting. Retention period: {{publisher.logRetention}}.

## How long we keep it

We keep the data of your player account as long as your account exists. When you delete it, the data is deleted with it: profile, binder, showcase cards, coin ledger, opening records, shop slots, the salon messages still kept, your referral link and advantage-code activations. If you were a player's referrer, their link stays, without your identity. The deletion is immediate and irreversible. You do it yourself from your profile settings, or from the acceptance screen if you refuse the texts.

The accepted version of the texts is kept with your account; only you and the server can read it.

## Your rights

You can ask for access to your data, its correction, its deletion, its portability or the restriction of its processing, and you can object to processing based on our legitimate interest. You can edit your profile and delete your account yourself in your profile settings. For any other request, write to us at {{publisher.rgpdEmail}}.

You can also lodge a complaint with the CNIL.

## Cookies

The game only uses strictly necessary cookies, detailed in the [cookie policy](/en/legal/cookies).
