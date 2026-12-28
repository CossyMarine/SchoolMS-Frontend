const page = (title, body, sign) =>
  `<p style="text-align:right">{{date}}<br>Ref: {{ref}}</p><h2>${title}</h2><p>${body}</p><p><br>Yours faithfully,</p><p><br>{{principal}}<br>${sign}</p>`;
const parent = "Dear {{guardian}},<br><br>";
const staff = "Dear {{staff}},<br><br>";

const LIST = [
  ["Official letter", "Letters", "Dear Sir or Madam,<br><br>[message]"],
  ["Invitation letter", "Letters", parent + "You are invited to [event] on [date] at [time]."],
  ["Admission letter", "Learners", parent + "We are pleased to offer {{learner}} (admission {{adm}}) a place in {{class}} at {{school}}."],
  ["Transfer letter", "Learners", "This confirms that {{learner}}, admission {{adm}}, of {{class}}, is transferring from {{school}}."],
  ["Recommendation letter", "Learners", "I am pleased to recommend {{learner}}, a learner in {{class}} at {{school}}."],
  ["Certificate", "Learners", "This certificate is awarded to<br><br><b>{{learner}}</b><br><br>for [achievement]"],
  ["Staff appointment", "Staff", staff + "You are appointed as [position] at {{school}} from [date]."],
  ["Warning letter", "Staff", staff + "This letter concerns [matter]. You are required to [action] by [date]."],
  ["Leave letter", "Staff", staff + "Your request for leave from [date] to [date] has been [decision]."],
  ["Parent circular", "Circulars", "Dear parent or guardian,<br><br>[message]"],
  ["Newsletter", "Circulars", "<b>This month at {{school}}</b><br>[news]"],
  ["Meeting notice", "Meetings", "A meeting will be held on [date] at [time] in [venue]."],
  ["Meeting agenda", "Meetings", "</p><ol><li>Opening</li><li>Previous minutes</li><li>[item]</li><li>Any other business</li></ol><p>"],
  ["Minutes", "Meetings", "Present: [names]</p><table><tr><td><b>Matter</b></td><td><b>Decision</b></td><td><b>Owner</b></td></tr><tr><td><br></td><td><br></td><td><br></td></tr></table><p>"],
  ["Internal memo", "Office", "To: {{staff}}<br>Subject: [subject]<br><br>[message]"],
  ["Report", "Office", "<b>Summary</b><br>[text]<br><br><b>Recommendations</b><br>[text]"],
];
const SHOW = { desk: null, teacher: ["Letters", "Learners", "Circulars", "Meetings", "Office"], library: ["Letters", "Office"] };

export const builtIns = (area, signTitle) =>
  LIST.filter(([, c]) => !SHOW[area] || SHOW[area].includes(c))
    .map(([name, category, body]) => ({ name, category, html: page(name, body, signTitle), builtIn: true }));
