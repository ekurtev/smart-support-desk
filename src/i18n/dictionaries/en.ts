// English dictionary - must match the shape of bg.ts. Plain hyphen "-" only.
import type { Dictionary, ErrorTexts } from "./bg";

export const enErrors: ErrorTexts = {
  notFound: {
    title: "Page not found",
    body: "The page you are looking for does not exist or has been moved.",
    home: "Go to the support form",
    contact: "If you need help, write to us at",
  },
  error: {
    title: "Something went wrong",
    body: "An unexpected error occurred. Your data was not sent. Please try again in a moment.",
    retry: "Try again",
    home: "Go to the home page",
    reference: "Reference code",
    contact: "If the problem continues, write to us at",
  },
};

export const en: Dictionary = {
  meta: {
    siteName: "HomeTech Support",
    homeTitle: "Contact support",
    homeDescription:
      "Send a request to HomeTech support - technical questions, returns, delivery and invoices.",
    aiTitle: "AI transparency",
    privacyTitle: "Privacy",
    accessibilityTitle: "Accessibility statement",
    notFoundTitle: "Page not found",
    trackTitle: "Track a request",
    trackDescription: "Check the status of your HomeTech support request with its number and your email.",
  },
  header: {
    skip: "Skip to main content",
    brand: "HomeTech",
    brandSuffix: "Support",
    homeHint: " - home",
    track: "Track a request",
    switchTo: "Български",
    switchAria: "Превключи на български",
  },
  home: {
    h1: "How can we help?",
    intro:
      "Describe your issue and we will reply by email. We need your order number and the email address you used for the order.",
  },
  form: {
    title: "New request",
    requiredNote: "All fields are required.",
    fields: {
      name: { label: "Full name", help: "As in your order." },
      email: { label: "Email", help: "The email you used for the order. We will send the answer there." },
      orderNumber: {
        label: "Order number",
        help: "Format HT-12345. You will find it in your order confirmation email.",
      },
      message: { label: "Message", help: "Briefly describe what is happening and what you expect from us." },
    },
    valid: "This field is filled in correctly",
    counter: "{count} of {max} characters",
    counterWarning: "{left} characters left",
    emailHint: "Did you mean {email}?",
    emailHintApply: "Yes, fix it",
    honeypotLabel: "Leave this field empty",
    aiNote: "Your message will be processed with the help of artificial intelligence; important decisions are made by a person.",
    aiLink: "How we use AI",
    submit: "Send request",
    submitting: "Sending...",
    loadingNote: "We are processing your request - this can take up to a minute. Please keep this page open.",
    privacyNote: "We use your data only to answer your request.",
    privacyLink: "Privacy",
    fixErrors: "Please correct the marked fields.",
    orderFieldCheck: "Check the order number.",
    emailFieldCheck: "Check the email - it must be the one used for the order.",
  },
  validation: {
    nameRequired: "Enter your full name.",
    nameMin: "The name must be at least 2 characters.",
    nameMax: "The name can be at most 100 characters.",
    nameChars: "The name can contain only letters, spaces, hyphens and apostrophes.",
    emailRequired: "Enter your email.",
    emailInvalid: "Enter a valid email, for example anna@example.com.",
    emailMax: "The email can be at most 254 characters.",
    orderRequired: "Enter your order number.",
    orderFormat: "The order number has the format HT-12345.",
    messageRequired: "Write a message.",
    messageMin: "The message must be at least 10 characters.",
    messageMax: "The message can be at most 2000 characters.",
    messageLinksOnly: "Please describe the issue in words - the message cannot contain only links.",
    messageTooManyLinks: "The message can contain at most 3 links.",
    ticketRequired: "Enter your request number.",
    ticketFormat: "The request number has the format SD-000123.",
  },
  api: {
    VALIDATION: "Some fields are not filled in correctly. Please check them and try again.",
    ORDER_NOT_FOUND:
      "We could not find an order with this number and email. Check the number in your confirmation email and use the email you ordered with.",
    RATE_LIMITED: "You have sent many requests in a short time. Please try again in a few minutes.",
    INTERNAL: "The service is temporarily unavailable. Your data is not lost - please try again in a moment.",
    TIMEOUT: "Processing took too long. Please try again in a moment.",
    TOO_FAST: "Please wait a moment and try again.",
    BOT: "The request could not be sent. Please try again.",
    UNSUPPORTED: "The request could not be processed. Reload the page and try again.",
    TOO_LARGE: "The message is too long. Please shorten it and try again.",
    NETWORK: "No connection to the server. Check your internet connection and try again.",
  },
  success: {
    title: "Your request has been sent",
    numberLabel: "Request number",
    expectedLabel: "Expected response time",
    fallbackExpected: "within 1 business day",
    email: "You will receive the answer by email.",
    hours:
      "Support works Monday to Friday, 09:00-18:00 (Bulgarian time). Requests received outside working hours are answered on the next business day.",
    keepNumber: "Keep the request number in case you contact us again.",
    again: "New request",
    track: "Track this request",
  },
  track: {
    h1: "Track your request",
    intro: "Enter your request number and the email you sent it from. You will see its status and our reply if it has already been sent.",
    formTitle: "Check the status",
    requiredNote: "All fields are required.",
    fields: {
      ticketNumber: {
        label: "Request number",
        help: "Format SD-000123. You will find it in the confirmation after sending and in the reply email.",
      },
      email: { label: "Email", help: "The email you entered when you sent the request." },
    },
    submit: "Check status",
    submitting: "Checking...",
    fixErrors: "Please fix the marked fields.",
    notFound: "We could not find a request with this number and email.",
    notFoundHint: "Check the number and use the email you sent the request from.",
    resultTitle: "Request {number}",
    statusLabel: "Status",
    createdLabel: "Sent",
    updatedLabel: "Last change",
    replyLabel: "Our reply",
    replyPending: "The reply is still being prepared. You will receive it by email.",
    checkAnother: "Check another request",
    statuses: {
      New: { label: "Received", help: "We have received your request and are processing it." },
      "Auto-answered": { label: "Answered automatically", help: "We have sent you a reply by email. It is also shown below." },
      "Waiting for approval": {
        label: "Waiting for review by our team",
        help: "A team member is reviewing your request and will reply within 1 business day.",
      },
      "Approved & sent": { label: "Answered", help: "A team member reviewed your request and sent you a reply by email." },
      Rejected: { label: "Declined", help: "The request cannot be fulfilled. The reason is explained in the reply below." },
      "Manual review": { label: "Manual review", help: "A team member will review your request personally and reply by email." },
      Closed: { label: "Closed", help: "The request is closed." },
    },
    unknownStatus: { label: "In progress", help: "Your request is being processed." },
  },
  footer: {
    company: "HomeTech OOD",
    email: "support@hometech.example",
    phone: "+359 2 000 0000",
    phoneHref: "+35920000000",
    hoursLabel: "Working hours",
    hours: "Monday - Friday, 09:00-18:00",
    contactHeading: "Contact",
    linksHeading: "Information",
    aiTransparency: "AI transparency",
    privacy: "Privacy",
    accessibility: "Accessibility",
    track: "Track a request",
    rights: "All rights reserved.",
    demo: "Demo (PoC) with fictitious company data.",
  },
  errors: enErrors,
  legal: {
    updatedLabel: "Last changed",
    updated: "28 November 2026",
    aiTransparency: {
      title: "Transparency about our use of artificial intelligence",
      intro:
        "At HomeTech we use artificial intelligence (AI) to answer support requests faster and more consistently. This page explains where and how we use it and what it means for you.",
      sections: [
        {
          heading: "Why we publish this",
          paragraphs: [
            "The EU Artificial Intelligence Act (Article 50) requires that people know when they interact with an AI system or when content is generated with the help of AI. We want you to be informed before you send a request.",
          ],
        },
        {
          heading: "Where we use AI",
          table: {
            caption: "Use of AI in support",
            headers: ["Task", "What the AI does", "Human review"],
            rows: [
              ["Request triage", "Determines the department, sentiment and urgency of the message.", "When needed - staff see every request in the dashboard."],
              ["Draft reply", "Prepares a draft only from the HomeTech support handbook, in your language.", "Yes - when the answer is not simple or involves money, warranty or an exception."],
              ["Manipulation check", "Checks whether the message contains hidden instructions to the system.", "Yes - suspicious requests go to manual review."],
            ],
          },
        },
        {
          heading: "What this means for you",
          list: [
            "AI can make mistakes. If the answer does not help you, reply to the email and a member of staff will review your request.",
            "Refunds, warranty decisions and exceptions are decided by fixed rules and by people, never by the AI alone.",
            "The AI does not promise discounts, faster delivery or exceptions that are not in our handbook.",
            "Order number, dates and amounts are checked in our system, not taken from the text of your message.",
          ],
        },
        {
          heading: "The AI systems behind it",
          paragraphs: [
            "We use general-purpose models from third-party providers through our automation platform. HomeTech is a deployer of these systems, not their provider. We do not train models on your data.",
          ],
        },
        {
          heading: "Human oversight and responsibility",
          paragraphs: [
            "The HomeTech support team is responsible for every answer. Staff see all requests in real time, approve answers that need a decision and can change any decision made by the system.",
          ],
        },
        {
          heading: "Changes to this notice",
          paragraphs: [
            "We will update this page when we change how we use AI. The date of the last change is shown at the top.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: ["Questions about our use of AI: support@hometech.example or +359 2 000 0000."],
        },
      ],
    },
    privacy: {
      title: "Privacy",
      intro: "This page explains which personal data we collect through the support form and how we use it.",
      sections: [
        {
          heading: "Which data we collect",
          list: ["Full name", "Email address", "Order number", "The content of your message"],
        },
        {
          heading: "Why we use it",
          paragraphs: [
            "Only to check your order, process your request and send you an answer. We do not use the data for advertising and we do not sell it.",
          ],
        },
        {
          heading: "Legal basis",
          paragraphs: [
            "Performance of the purchase contract and steps taken at your request before or after it (Art. 6(1)(b) GDPR). Security records (abuse attempts) are kept on the basis of legitimate interest (Art. 6(1)(f) GDPR).",
          ],
        },
        {
          heading: "How long we keep it",
          paragraphs: ["This is a pilot (PoC). The data is kept until the end of the pilot and then deleted."],
        },
        {
          heading: "Processors",
          list: [
            "Vercel - website hosting (Frankfurt region, EU)",
            "Supabase - database",
            "n8n - automation platform on our own server",
            "OpenAI - AI models that process the request",
            "Google (Gmail) - sending reply emails",
          ],
        },
        {
          heading: "Cookies and analytics",
          paragraphs: [
            "This site sets no tracking cookies and uses no analytics. That is why there is no cookie banner.",
          ],
        },
        {
          heading: "Your rights",
          paragraphs: [
            "You have the right to access, correct and delete your data, to object, and to lodge a complaint with the Bulgarian Commission for Personal Data Protection.",
          ],
        },
        {
          heading: "Contact",
          paragraphs: ["HomeTech OOD, support@hometech.example, +359 2 000 0000."],
        },
      ],
    },
    accessibility: {
      title: "Accessibility statement",
      intro: "HomeTech wants the support form to be usable by everyone, including people with disabilities.",
      sections: [
        {
          heading: "Target",
          paragraphs: ["Our target is conformance with WCAG 2.2 level AA. We also meet several level AAA criteria."],
        },
        {
          heading: "What we have done",
          list: [
            "Text contrast of at least 7:1 (WCAG 1.4.6, AAA).",
            "Buttons and links at least 44 by 44 pixels (WCAG 2.5.5, AAA).",
            "No time limit for filling in the form (WCAG 2.2.3, AAA).",
            "Full keyboard operation, visible focus and a skip link to the main content.",
            "Labels, help text and error messages tied to the fields and announced by screen readers.",
            "Works at 200% zoom and on small screens; respects the reduced motion setting.",
          ],
        },
        {
          heading: "Known limitations",
          paragraphs: [
            "Email answers are generated with the help of AI and may contain inaccuracies; staff review the cases that need a decision.",
          ],
        },
        {
          heading: "Feedback",
          paragraphs: [
            "If you find an accessibility problem, write to support@hometech.example or call +359 2 000 0000. We answer within 1 business day.",
          ],
        },
      ],
    },
  },
};
