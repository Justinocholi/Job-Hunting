import { expect, test } from "@playwright/test";
import { csvTemplate } from "../lib/csv";

test("desktop workflow imports a job, matches a PDF, tracks, schedules and downloads drafts",async ({page})=>{
  let uploads = 0;
  await page.route("**/api/resumes", route => {
    uploads++;
    return route.fulfill({status: 500, body: ""});
  });
  await page.route("**/api/discovery",route=>route.fulfill({json:{configured:true,boards:[],unavailable:[]}}));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
  await expect(page.getByRole("heading",{name:"Job search dashboard"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Recent openings"})).toBeVisible();
  await page.getByRole("button",{name:"Upload resume",exact:true}).first().click();
  let dialog=page.getByRole("dialog");
  await dialog.getByLabel("Resume name").fill("Design profile");
  await dialog.locator('input[type="file"]').setInputFiles("tests/fixtures/resume.pdf");
  await dialog.getByRole("button",{name:"Upload resume"}).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Design profile")).toBeVisible();

  await page.getByRole("button",{name:"Explore jobs"}).click();
  await page.getByRole("button",{name:"Import CSV"}).click();
  dialog=page.getByRole("dialog");
  const posted=new Date().toISOString().slice(0,10);
  const content=csvTemplate+`Design Engineer,Example Labs,Remote,Remote,$100k,100000,120000,USD,${posted},Senior,Design,Full-time,Build interfaces,https://example.com/job,Restricted,Nigeria,React|Figma|Docker,\n`;
  await dialog.locator('input[type="file"]').setInputFiles({name:"jobs.csv",mimeType:"text/csv",buffer:Buffer.from(content+content.split("\n")[1]+"\n")});
  await dialog.getByRole("button",{name:"Import jobs"}).click();
  await expect(dialog.getByText("1 imported · 1 duplicate or expired.")).toBeVisible();
  await dialog.getByRole("button",{name:"Done"}).click();

  await page.getByRole("button",{name:"Filters"}).click();
  await page.getByRole("combobox",{name:"Eligibility",exact:true}).selectOption("Restricted");
  await expect(page.getByText("No jobs match these filters")).toBeVisible();
  await page.getByRole("combobox",{name:"Eligibility",exact:true}).selectOption("Eligible");
  await page.getByLabel("Minimum annual salary").fill("110000");
  await expect(page.getByText("67% match")).toBeVisible();
  await expect(page.getByRole("link",{name:"Apply"})).toHaveAttribute("href","https://example.com/job");
  await page.getByRole("button",{name:"Save Design Engineer"}).click();
  await page.getByRole("button",{name:"View details"}).click();
  dialog=page.getByRole("dialog");
  await expect(dialog.getByText("2 of 3 listing skills appear in your resume.")).toBeVisible();
  await expect(dialog.getByText("Docker",{exact:true})).toBeVisible();
  await dialog.getByLabel("Tracker status").selectOption("Applied");
  await dialog.getByRole("button",{name:"Tailor application"}).click();
  await page.getByRole("button",{name:"Generate drafts"}).click();
  await expect(page.getByLabel("Edit tailored resume")).toHaveValue(/React, Figma/);
  await page.getByRole("button",{name:"Cover letter",exact:true}).click();
  await expect(page.getByLabel("Edit cover letter")).toHaveValue(/Example Labs/);
  const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Download cover letter"}).click()]);
  expect(download.suggestedFilename()).toBe("cover-letter.txt");

  await page.getByRole("button",{name:"My Applications",exact:true}).click();
  await page.getByLabel("Status for Design Engineer").selectOption("Interview");
  const future=new Date();
  future.setDate(future.getDate()+5);
  await page.getByLabel("Interview date for Design Engineer").fill(future.toISOString().slice(0,16));
  await page.getByRole("button",{name:"Dashboard",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Upcoming interviews"})).toBeVisible();
  await expect(page.locator(".activity-list").getByText("Example Labs",{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.locator(".activity-list").getByText("Example Labs",{exact:true})).toBeVisible();

  await page.getByRole("button",{name:"My Resumes",exact:true}).click();
  await page.getByRole("button",{name:"Upload resume"}).click();
  dialog=page.getByRole("dialog");
  await dialog.getByLabel("Resume name").fill("Engineering profile");
  await dialog.locator('input[type="file"]').setInputFiles("tests/fixtures/resume.docx");
  await dialog.getByRole("button",{name:"Upload resume"}).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading",{name:"Engineering profile"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Design profile"})).toBeVisible();
  expect(uploads).toBe(0);
  await page.getByRole("button",{name:"Use for matching"}).click();
  await expect(page.locator(".resume-card").filter({hasText:"Design profile"}).getByText("Active for matching")).toBeVisible();
});

test("mobile navigation, search, dark mode and location preferences work without overflow",async ({page})=>{
  await page.route("**/api/discovery",route=>route.fulfill({json:{configured:true,boards:[{prefix:"test-",jobs:[{
    id:"test-one",title:"Growth Designer",company:"Studio",mode:"Hybrid",location:"NYC",countries:["US"],
    eligibility:"Restricted",posted:new Date().toISOString().slice(0,10),url:"https://example.com/job",
    type:"Full-time",industry:"Design",salary:"",experience:"Senior",skills:[],description:"",
  }]}],unavailable:[]}}));
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme","light");
  await expect(page.getByRole("heading",{name:"Find the right job, faster."})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button",{name:"Switch to dark mode"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await page.getByRole("button",{name:"Open navigation"}).click();
  await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.getByLabel("Display name").fill("Jordan");
  await page.getByLabel("Country").fill("United States");
  await page.getByRole("button",{name:"Save preferences"}).click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  await page.getByLabel("Search jobs",{exact:true}).fill("Studio");
  await page.getByLabel("Search jobs",{exact:true}).press("Enter");
  await expect(page.getByRole("button",{name:"Growth Designer",exact:true})).toBeVisible();
  await expect(page.getByText("Eligible",{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
});

test("document API rejects unsupported files",async ({request})=>{
  const bad=await request.post("/api/resumes",{multipart:{resume:{name:"resume.pdf",mimeType:"application/pdf",buffer:Buffer.from("Not a PDF")}}});
  expect(bad.status()).toBe(415);
  expect(await bad.json()).toEqual({error:"Choose a valid PDF or DOCX file."});
  for (const extension of ["pdf","docx"]) {
    const file = await import("node:fs/promises").then(fs => fs.readFile("tests/fixtures/resume." + extension));
    const response = await request.post("/api/resumes", {
      multipart: {resume: {name: "cv." + extension, mimeType: "application/octet-stream", buffer: file}},
    });
    expect(response.status()).toBe(200);
    expect((await response.json()).skills).toContain("Figma");
  }
});

test("a feed failure shows recovery actions and no example listings",async ({page})=>{
  await page.route("**/api/discovery",route=>route.fulfill({status:502,json:{unavailable:["Simplify"]}}));
  await page.goto("/");
  await expect(page.getByRole("button",{name:"Retry"})).toBeVisible();
  await expect(page.getByText("No open jobs yet")).toBeVisible();
  await expect(page.locator(".job-card")).toHaveCount(0);
});

test("live feed opens real application links and preserves requirements and tracking",async ({page})=>{
  test.skip(process.env.JOBPILOT_LIVE !== "1","Opt in to the external feed check");
  test.setTimeout(60000);
  await page.goto("/");
  const card=page.locator(".job-card").first();
  await expect(card).toBeVisible({timeout:30000});
  await expect(card).toContainText("via Simplify");
  const link=await card.getByRole("link",{name:"Apply"}).getAttribute("href");
  expect(link).toMatch(/^https:\/\//);
  await expect(card).toContainText("No score");
  await card.getByText("View details").click();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByRole("link",{name:"Apply on website"})).toHaveAttribute("href",link!);
  await dialog.getByLabel("Job requirements").fill("React, Figma and Docker");
  await dialog.getByRole("button",{name:"Save requirements"}).click();
  await dialog.getByLabel("Tracker status").selectOption("Saved");
  await dialog.getByRole("button",{name:"Close dialog"}).click();
  await page.getByRole("button",{name:"Upload resume",exact:true}).first().click();
  await dialog.locator('input[type="file"]').setInputFiles("tests/fixtures/resume.pdf");
  await dialog.getByRole("button",{name:"Upload resume"}).click();
  await expect(dialog).toBeHidden();
  const refreshed=page.waitForResponse("**/api/discovery");
  await page.reload();
  await refreshed;
  await page.getByRole("button",{name:"My Applications",exact:true}).click();
  await page.locator(".tracker-row .job-title").click();
  await expect(dialog.getByLabel("Job requirements")).toHaveValue("React, Figma and Docker");
  await expect(dialog.getByText("67% skill match")).toBeVisible();
});
