export type RuleItem = { k: "rule"; n: string; t: string; subs: string[] } | { k: "bullet"; t: string } | { k: "para"; t: string };
export type RuleSection = { id: string; num: string; title: string; items: RuleItem[] };

/** The community rules. Edit the wording here; the page lays it out. */
export const RULE_SECTIONS: RuleSection[] = [
  {
    "id": "about",
    "num": "1",
    "title": "About PlateVault",
    "items": [
      {
        "k": "rule",
        "n": "1.1",
        "t": "PlateVault is a non-commercial community for spotting, photographing and cataloguing license plates and vehicles, mainly across Europe.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "1.2",
        "t": "It is run by its owner and looked after by moderators and administrators. They enforce these rules and make the final call on anything concerning the site.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "1.3",
        "t": "We aim to keep the site online all the time but cannot promise it. Maintenance and technical problems can cause downtime.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "1.4",
        "t": "These rules can change. We will update the date at the top. Using the site after a change means you accept the new version.",
        "subs": []
      }
    ]
  },
  {
    "id": "accounts",
    "num": "2",
    "title": "Accounts",
    "items": [
      {
        "k": "rule",
        "n": "2.1",
        "t": "Registration is free. An account belongs to one person.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "2.2",
        "t": "One person, one account. Second accounts are not allowed, and opening a new account to get around a ban gets every linked account permanently banned.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "2.3",
        "t": "Accounts are for people, not for companies, organisations or authorities. Businesses that want to work with PlateVault should contact us first.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "2.4",
        "t": "Your username, bio and profile pictures must follow these rules. That means no offensive or hateful names, no pretending to be another person, a moderator, an administrator, or a public figure, and nothing too close to an existing name.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "2.5",
        "t": "Usernames use letters, numbers, dots and underscores, 3 to 20 characters. We may change a username that breaks these rules. If we do, you will be told by email.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "2.6",
        "t": "Keep your password private. Everything done through your account is your responsibility. Do not share your login, and tell us if you think someone has accessed your account.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "2.7",
        "t": "You can ask us to delete your account through the contact page. Photos you posted may be removed with it. Some data may stay in backups for a limited time, as described in the Privacy Policy.",
        "subs": []
      }
    ]
  },
  {
    "id": "uploads",
    "num": "3",
    "title": "What you can post",
    "items": [
      {
        "k": "rule",
        "n": "3.1",
        "t": "A spot is a photo of a real vehicle carrying a real license plate, together with the plate's details.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "3.2",
        "t": "**Your own photos.** Post only photos you took yourself, or photos you have clear permission to post. By uploading you confirm you have the right to do so.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "3.3",
        "t": "**Photos by someone else.** Only with their consent. State in the description that you are not the photographer and credit them by name.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "3.4",
        "t": "**Real plates only.** The plate must be a genuine, legally issued plate on a vehicle. Not allowed: novelty, souvenir, replica or fantasy plates, plates made up or edited in an image, and plates on toy or model vehicles.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "3.5",
        "t": "**Real photos only.** Not allowed:",
        "subs": [
          "pictures made, changed or \"improved\" with AI or similar tools;",
          "photos of a screen, a TV, a monitor or a printed photo;",
          "renders, game screenshots and drawings;",
          "images where the plate has been changed, covered by edits or invented."
        ]
      },
      {
        "k": "rule",
        "n": "3.6",
        "t": "**Editing.** Brightness, contrast, colour, straightening and cropping are fine. Compositing, heavy filters, retouching, or anything that changes what was really there is not.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "3.7",
        "t": "**Plate-only photos.** A photo of a plate that is not on a vehicle (for example a plate in a collection or on a wall) is accepted only when nobody has posted that plate on a vehicle yet. The plate must fill at least a third of the picture, be straight on, and be fully readable. If a photo of it on a vehicle is posted later, the plate-only photo may be removed.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "3.8",
        "t": "**Vehicles that are not on public roads.** A parked vehicle in a car park, garage, show or museum is fine, as long as the plate and vehicle are real. Photograph from where you are allowed to be. Never trespass, and never take photos while driving or in a way that puts you or others at risk.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "3.9",
        "t": "**Police, military, diplomatic and official plates** are welcome like any other plate. Do not post anything that shows sensitive locations or security details, such as the inside of a restricted site, or that could identify officers or personnel.",
        "subs": []
      }
    ]
  },
  {
    "id": "quality",
    "num": "4",
    "title": "Photo quality",
    "items": [
      {
        "k": "rule",
        "n": "4.1",
        "t": "Every character on the plate must be readable. Photos where the plate is cut off, blurred, blocked or too small to read are not accepted.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "4.2",
        "t": "The vehicle must be properly visible in the picture. Photos where the main subject is something else (a landscape, a person, a building) are not accepted.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "4.3",
        "t": "Photos must be landscape or square, at least 640 x 480 pixels. We recommend the largest version you have.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "4.4",
        "t": "Very dark, blown-out, heavily compressed or pixelated photos can be hidden or removed.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "4.5",
        "t": "No watermarks or text over the plate or the vehicle. A small credit in a corner is fine.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "4.6",
        "t": "When there are several photos of the same plate, moderators may keep the best one and hide the weaker ones.",
        "subs": []
      }
    ]
  },
  {
    "id": "details",
    "num": "5",
    "title": "Plate and vehicle details",
    "items": [
      {
        "k": "rule",
        "n": "5.1",
        "t": "**Plate text.** Enter it exactly as it is printed, including spacing and separators where the official format has them.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "5.2",
        "t": "**Country and plate type.** Choose the country that issued the plate and the plate type that matches it (regular, electric, vanity, official, historic, and so on). If the country offers the choice, pick the region, district or code shown on the plate.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "5.3",
        "t": "**Make, model, generation and trim.** Fill them in when you can see or are sure of them. If you are not sure, leave the field empty. A wrong guess is worse than a blank.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "5.4",
        "t": "**Colour and other tags.** Tag what is really there, not what you wish was there.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "5.5",
        "t": "**Hashtags.** Hashtags go in the description and are for finding things. Use real, relevant tags only. Do not stuff a description with tags and do not use tags to advertise.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "5.6",
        "t": "If you notice an error in your own spot, edit it. If it is someone else's, report it.",
        "subs": []
      }
    ]
  },
  {
    "id": "location",
    "num": "6",
    "title": "Description and location",
    "items": [
      {
        "k": "rule",
        "n": "6.1",
        "t": "Every spot has one description. It must start with where the photo was taken: city and country at the least, for example \"Berlin, Germany\" or \"Tirana, Albania\". After that you can add anything else that is worth saying about the sighting.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "6.2",
        "t": "The place is where you took the photo, not where the vehicle is registered.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "6.3",
        "t": "Do not put in street names, house numbers, exact GPS coordinates or anything else that could point to a private address.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "6.4",
        "t": "Do not say where a vehicle is right now or where it will be. A spot is a record of the past, not a way to follow someone.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "6.5",
        "t": "A false or misleading location can lead to the spot being removed and to a sanction.",
        "subs": []
      }
    ]
  },
  {
    "id": "repeats",
    "num": "7",
    "title": "Repeats and duplicates",
    "items": [
      {
        "k": "rule",
        "n": "7.1",
        "t": "Do not upload the same plate on the same vehicle twice.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "7.2",
        "t": "A repeat is welcome when it adds something new. That means any of the following:",
        "subs": [
          "a different vehicle wearing the same plate, or a different plate on the same vehicle;",
          "a clearly different place or occasion, such as another town, another trip or another day. A county, council or regional border on its own is not the test. The question is whether it is a genuinely separate sighting;",
          "a clearly different angle or scene;",
          "a visible change to the vehicle or plate, such as modifications, a new plate type or a new tag."
        ]
      },
      {
        "k": "rule",
        "n": "7.3",
        "t": "Photos taken seconds apart in the same spot count as one sighting. Choose the best one.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "7.4",
        "t": "If you are unsure whether a repeat is allowed, upload it. We would rather have a good extra photo than miss one. Moderators can merge or hide real duplicates.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "7.5",
        "t": "If you only have extra information about a spot already posted, add it as a comment on the original.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "7.6",
        "t": "**Replacements.** You may ask to replace a photo only when the new photo is clearly better: sharper, better lit, plate fully readable. Do not swap photos back and forth, and do not replace a good photo with a similar one.",
        "subs": []
      }
    ]
  },
  {
    "id": "privacy",
    "num": "8",
    "title": "Privacy and safety",
    "items": [
      {
        "k": "rule",
        "n": "8.1",
        "t": "People are not the subject. Do not post photos where identifiable private people are the focus. Blur or crop faces of people who can be recognised. Public figures acting in their public role are an exception.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "8.2",
        "t": "Do not post personal data about other people, such as names, addresses, phone numbers, workplaces or daily routines, whether in a description, a comment or a message.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "8.3",
        "t": "Do not use PlateVault to find, follow, track or harass anyone. Do not try to work out who owns a plate, and do not share information you find about owners.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "8.4",
        "t": "Do not post photos of accident scenes where people are visibly injured or killed.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "8.5",
        "t": "**Removal requests.** If you own a vehicle shown on PlateVault and want your plate hidden or the spot removed, contact us. We take these requests seriously and usually agree. Private owners come first.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "8.6",
        "t": "Stay safe while spotting. Obey the law, respect private property, and never put yourself or others at risk to get a photo.",
        "subs": []
      }
    ]
  },
  {
    "id": "prohibited",
    "num": "9",
    "title": "Prohibited content",
    "items": [
      {
        "k": "para",
        "t": "These are not allowed anywhere on PlateVault, including photos, descriptions, comments, messages, bios and usernames:"
      },
      {
        "k": "bullet",
        "t": "pornographic, sexually explicit or obscene material;"
      },
      {
        "k": "bullet",
        "t": "violence, gore or graphic injury;"
      },
      {
        "k": "bullet",
        "t": "hate, or content that attacks people for their race, ethnicity, nationality, religion, gender, sexual orientation, disability or any other characteristic;"
      },
      {
        "k": "bullet",
        "t": "harassment, threats, doxxing and targeted abuse;"
      },
      {
        "k": "bullet",
        "t": "spam, advertising, scams, links to harmful sites, and referral or fundraising pitches;"
      },
      {
        "k": "bullet",
        "t": "anything illegal, or anything that infringes someone else's rights;"
      },
      {
        "k": "bullet",
        "t": "malware, scraping bots and attempts to break or overload the site."
      },
      {
        "k": "para",
        "t": "Prohibited content is removed straight away."
      }
    ]
  },
  {
    "id": "conduct",
    "num": "10",
    "title": "Comments, messages and conduct",
    "items": [
      {
        "k": "rule",
        "n": "10.1",
        "t": "Be respectful, as you would in a car park conversation with a stranger who shares your interest.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "10.2",
        "t": "Comments should be about the spot. Off-topic arguments, baiting and flame wars will be removed.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "10.3",
        "t": "To say thanks or show you like a spot, use the like button. A comment that only says \"nice\" or \"thanks\" adds noise.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "10.4",
        "t": "Do not use comments to point out mistakes or to push a \"better\" photo. Use the report button on the spot.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "10.5",
        "t": "Do not advertise, ask for likes or follows, or post the same comment on many spots. A link is fine when it truly relates to the spot, such as a source or a related photo.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "10.6",
        "t": "Do not impersonate other members, moderators, administrators or public figures.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "10.7",
        "t": "**Private messages** follow the same rules. Do not send spam, unwanted bulk messages or harassment. You can block people and report messages.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "10.8",
        "t": "Disagree with a moderation decision? Contact us or message an administrator. Do not argue it out in the comments, and do not attack moderators publicly.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "10.9",
        "t": "You are not allowed to use automated tools, scripts or bots to post, like, follow, message or collect data from PlateVault without our written permission.",
        "subs": []
      }
    ]
  },
  {
    "id": "reports",
    "num": "11",
    "title": "Reports",
    "items": [
      {
        "k": "rule",
        "n": "11.1",
        "t": "Use the report button on a spot for wrong plate text, a wrong vehicle or tags, a duplicate, a wrong location, or anything that breaks these rules.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "11.2",
        "t": "Say what is wrong, briefly and politely. Reports are read by the moderation team.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "11.3",
        "t": "Report in good faith. Reporting the same thing again and again, or using reports to harass someone, is itself a rule violation.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "11.4",
        "t": "We may not tell you what we decided on a report, but we do read them all.",
        "subs": []
      }
    ]
  },
  {
    "id": "moderation",
    "num": "12",
    "title": "Moderation and sanctions",
    "items": [
      {
        "k": "rule",
        "n": "12.1",
        "t": "Moderators and administrators enforce these rules. They can edit tags, hide or remove content, remove comments, and apply sanctions.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "12.2",
        "t": "Sanctions normally escalate: content removed, then a warning, then a temporary ban, then a permanent ban. Which step we use depends on how serious the violation is and whether it is a repeat.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "12.3",
        "t": "Temporary bans typically last 3 to 30 days.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "12.4",
        "t": "Some violations can lead straight to a permanent ban without a warning:",
        "subs": [
          "prohibited content (section 9);",
          "using multiple accounts to get around a ban;",
          "trying to harm the security or integrity of the site;",
          "posting fake or AI-generated photos on purpose;",
          "doxxing, stalking or targeted harassment."
        ]
      },
      {
        "k": "rule",
        "n": "12.5",
        "t": "You are told which rule you broke. Sanctions are normally applied within a month of us noticing the violation.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "12.6",
        "t": "**Appeals.** If you think a decision is wrong, contact an administrator, in good faith and within a reasonable time. We will review it. Administrators have the final say.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "12.7",
        "t": "We may remove content or restrict an account without notice when needed to protect the site, other members or the law.",
        "subs": []
      }
    ]
  },
  {
    "id": "photos",
    "num": "13",
    "title": "Your photos and our site",
    "items": [
      {
        "k": "rule",
        "n": "13.1",
        "t": "You keep the copyright in your photos.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "13.2",
        "t": "By uploading, you give PlateVault a worldwide, free, non-exclusive licence to store, display, resize and distribute your photo on the site and in connection with it, for example on spot pages, lists, social previews and in our own posts about the site.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "13.3",
        "t": "You are responsible for what you upload and for any claim that arises from it.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "13.4",
        "t": "Uploaded photos stay on PlateVault unless you ask for removal and it is approved, or we remove them under these rules. See the Privacy Policy for more.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "13.5",
        "t": "**Copyright complaints.** If you believe a photo on PlateVault infringes your rights, contact us with a link to the spot and proof that it is yours. We will review it and remove it when it is justified.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "13.6",
        "t": "PlateVault's name, logo and look belong to PlateVault and may not be copied or used without written permission.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "13.7",
        "t": "Other people's photos on PlateVault may not be copied, scraped or reposted elsewhere without their owner's permission.",
        "subs": []
      }
    ]
  },
  {
    "id": "liability",
    "num": "14",
    "title": "Liability",
    "items": [
      {
        "k": "rule",
        "n": "14.1",
        "t": "PlateVault is provided as is. We do not guarantee that it is always available, error-free or fit for a particular purpose.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "14.2",
        "t": "Members are responsible for the content they post. We are not responsible for user content, and links to other websites are provided only for convenience.",
        "subs": []
      },
      {
        "k": "rule",
        "n": "14.3",
        "t": "To the extent the law allows, PlateVault is not liable for damage that comes from using the site or not being able to use it.",
        "subs": []
      }
    ]
  },
  {
    "id": "contact",
    "num": "15",
    "title": "Contact",
    "items": [
      {
        "k": "para",
        "t": "Questions, reports we cannot handle with the button, removal requests and appeals: use the contact page or message an administrator. For the legal side, see the Terms of Service and Privacy Policy."
      }
    ]
  }
];

export const RULE_SHORT: string[] = [
  "Post real photos that you took, or that you have permission to post.",
  "The plate must be fully readable and the vehicle must be in the picture.",
  "The description starts with the place: city and country, never a street or house number.",
  "Tag what you see. If you are not sure, leave it empty.",
  "Upload a repeat only when it shows something new.",
  "Keep people's privacy safe. No faces, no home addresses, no live locations.",
  "Be respectful. No spam, no ads.",
  "See a mistake? Press the report button instead of arguing."
];
