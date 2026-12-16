import type { Job } from "./jobs";

function day(offset: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
}

export function demoJobs(): Job[] {
  const shared = {experience: "Senior", industry: "Technology", type: "Full-time", currency: "USD", countries: []};
  return [
    {...shared, id:"demo-linear", brand:"linear", company:"Linear", title:"Senior Product Designer", location:"Remote · Worldwide", mode:"Remote",
      salary:"$150k – $190k", salaryMin:150000, salaryMax:190000, posted:day(2), eligibility:"Worldwide", sampleScore:96,
      url:"https://linear.app/careers", skills:["Product Design","Figma","Prototyping","Design Systems","User Research"],
      description:"Shape the future of how software teams build products. Work with engineering and product teams on complex workflows, prototypes, and design systems."},
    {...shared, id:"demo-figma", brand:"figma", company:"Figma", title:"Design Systems Lead", location:"Remote · EMEA", mode:"Remote",
      salary:"$140k – $175k", salaryMin:140000, salaryMax:175000, posted:day(3), eligibility:"Unclear", sampleScore:91,
      url:"https://www.figma.com/careers/", skills:["Figma","Design Systems","Accessibility","Stakeholder Management"],
      description:"Lead design system strategy and partner with cross-functional teams to make product experiences accessible and consistent."},
    {...shared, id:"demo-notion", brand:"notion", company:"Notion", title:"Product Designer, Growth", location:"New York, US", mode:"Hybrid",
      salary:"$135k – $165k", salaryMin:135000, salaryMax:165000, posted:day(4), eligibility:"Restricted", countries:["United States"], sampleScore:88,
      url:"https://www.notion.com/careers", skills:["Product Design","User Research","Data Analysis","Prototyping"],
      description:"Design onboarding and growth experiences that help more teams make the most of their workspace."},
    {...shared, id:"demo-vercel", brand:"vercel", company:"Vercel", title:"Frontend Engineer", location:"Remote · Worldwide", mode:"Remote",
      salary:"$130k – $170k", salaryMin:130000, salaryMax:170000, posted:day(1), eligibility:"Worldwide", sampleScore:84,
      url:"https://vercel.com/careers", skills:["React","Next.js","TypeScript","Accessibility"],
      description:"Build fast, accessible developer experiences using React, TypeScript, and Next.js."},
    {...shared, id:"demo-loom", brand:"loom", company:"Loom", title:"UX Researcher", location:"Remote · Worldwide", mode:"Remote",
      salary:"$110k – $150k", salaryMin:110000, salaryMax:150000, posted:day(7), eligibility:"Worldwide", sampleScore:81,
      url:"https://www.atlassian.com/company/careers", skills:["User Research","Communication","Storytelling","Data Analysis"],
      description:"Plan research, synthesize participant insights, and share clear recommendations with partner teams."},
    {...shared, id:"demo-stripe", brand:"stripe", company:"Stripe", title:"Product Marketing Manager", location:"London, UK", mode:"Onsite",
      salary:"£90k – £125k", salaryMin:90000, salaryMax:125000, currency:"GBP", posted:day(5), eligibility:"Restricted", countries:["United Kingdom"], sampleScore:73,
      url:"https://stripe.com/jobs", skills:["Marketing","Copywriting","Data Analysis","Stakeholder Management"],
      description:"Develop positioning and campaigns that help businesses learn about new payment products."},
  ];
}
