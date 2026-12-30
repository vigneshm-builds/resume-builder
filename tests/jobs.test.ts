import { expect, it } from 'vitest';
import { assessJob, matchJob } from '../src/score/match';
import { courseTerms } from '../src/score/courseTerms';

it('covers every course with at least forty distinct terms', () => {
  expect(courseTerms).toHaveLength(27);
  for (const { id, words } of courseTerms) expect(new Set(words.map(w => w.toLowerCase())).size, id).toBeGreaterThanOrEqual(40);
});

it('recognises forms without matching parts of longer words', () => {
  for (const form of ['invoice', 'invoices', 'invoicing', 'prepare invoices']) {
    expect(matchJob('Invoiced customers', form).matched).toEqual(['Invoicing']);
  }
  expect(matchJob('', 'reinvoiced').missing).toEqual([]);
  expect(matchJob('', 'தமிழ்invoice invoiceதமிழ் 𐐀invoice').missing).toEqual([]);
});

it('asks only about outstanding requirements', () => {
  expect(assessJob('', 'B.E./B.Tech or MCA. BLS required', 'MCA').educationChecks.map(q => q.word)).toEqual(['MCA', 'BLS certification']);
  expect(assessJob('', 'B.Sc Nursing or GNM', 'GNM').educationChecks).toEqual([{ word: 'GNM', found: true }]);
});
it('keeps plausible unlisted skills from comma lists', () => {
  expect(assessJob('', 'Python, Looker Studio, SnapLogic, Chennai, night shifts, 4 LPA, build reports, join immediately', '').other)
    .toEqual(['Looker Studio', 'SnapLogic']);
});

const first = `Junior web opening / freshers~Required: GraphQL, React and TypeScript|GraphQL|React|TypeScript
API team hiring! B.E./B.Tech or MCA. Work on microservices with Spring Boot and Docker.|Microservices|Spring Boot|Docker
Graduate analyst, Pune~- Data cleaning~- Power BI dashboards~- SQL|Data cleaning|Power BI|SQL
Intern wanted for data validation and feature engineering. Python preferred.|Data validation|Feature engineering|Python
SOC desk 0-1 yrs // SIEM, alert triage, Splunk // shifts|SIEM|Alert triage|Splunk
Junior analyst. Review alerts using Microsoft Sentinel. Log analysis required.|Microsoft Sentinel|Log analysis
Board team~Skills: soldering, PCB assembly, multimeter|Soldering|PCB assembly|Multimeter
Embedded opening — ESP32 with FreeRTOS. Must know UART.|ESP32|FreeRTOS|UART
Plant vacancy / relay testing, transformer maintenance, wiring|Relay testing|Transformer maintenance|Wiring
Electrical apprentice. Read single-line diagrams and assist with cable sizing and earthing.|Single line diagrams|Cable sizing|Earthing
Instrument trainee~- Loop checking~- Calibration of flow meters|Loop checking|Calibration|Flow meters
Automation fresher needed for PLC and HMI. Modbus is a plus.|PLC|HMI|Modbus
Tool room vacancy. Tool design, jigs and fixtures, SolidWorks|Tool design|Jigs and fixtures|SolidWorks
Quality engineer // PPAP / SPC / APQP. Pune. Apply today|PPAP|Statistical process control|APQP
Vehicle team. Must know engine diagnostics and CAN bus.|Engine diagnostics|CAN
EV intern needed — battery management system, vehicle testing, BOM|Battery management system|Vehicle testing|Bill of materials
Site Engineer~- Site visits and billing~- Levelling|Site visits|Billing|Levelling
Junior QS, Chennai. Prepare BOQ and rate analysis. Quantity takeoff preferred.|BOQ|Rate analysis|Quantity takeoff
Studio vacancy / approval drawings, site visits, Revit|Approval drawings|Site visits|Revit
Design intern needed for floor plans and 3D modeling using SketchUp.|Floor plans|3D modelling|SketchUp
Process trainee~Skills: HAZOP, equipment sizing, mass balance|HAZOP|Equipment sizing|Mass balance
Plant opening. Work on wastewater treatment and process optimisation.|Wastewater treatment|Process optimisation
Hospital trainee / medical equipment, preventive maintenance, service reports|Medical equipment|Preventive maintenance|Service reports
Device team needs a graduate with biomedical instrumentation and medical imaging.|Biomedical Instrumentation|Medical imaging
Field opening! Soil sampling, drip irrigation, seed testing. Freshers welcome.|Soil sampling|Drip irrigation|Seed testing
Farm intern~- Crop protection~- Farmer training~- Field trials|Crop protection|Farmer training|Field trials
QA fresher, manual testing, test cases and Jira|QA|Manual testing|Test cases|Jira
BCA or MCA. Join our web team for regression testing with Selenium.|Regression testing|Selenium
Lab trainee — sample preparation, titration and calibration|Sample preparation|Titration|Calibration
Analyst required for water analysis. Familiarity with HPLC and GLP preferred.|Water analysis|HPLC|GLP
Accounts Assistant~Prepare invoices. Maintain day book and stock register.|Invoicing|Day book|Stock register
BCom fresher / ledger posting, e-way bills, TallyPrime|Ledger posting|E-way bills|Tally Prime
Recruiter needed. Sourcing and screening resumes on Naukri.|Sourcing|Resume screening|Naukri
Management intern~- Onboarding~- Employee engagement~- Interview scheduling|Employee onboarding|Employee engagement|Interview scheduling
MBA graduate needed for brand strategy, marketing analytics and campaign management.|Brand strategy|Marketing analytics|Campaign management
Trainee vacancy! demand planning / procurement / vendor management|Demand planning|Procurement|Vendor management
Editorial assistant. Help with manuscript screening, fact checking and proofreading.|Manuscript screening|Fact checking|Proofreading
Outreach intern~Skills: qualitative research, transcription, survey design|Qualitative research|Transcription|Survey design
Social team hiring — reels, CapCut, content calendar|Reels|CapCut|Content calendar
Video intern needed. Colour grading in DaVinci Resolve is essential.|Colour grading|DaVinci Resolve
Fashion opening / fabric sourcing, tech packs, garment fitting|Fabric sourcing|Tech packs|Garment fitting
Designer~- Wireframing with Figma~- Usability testing|Wireframing|Figma|Usability testing
Medical Representative. Product detailing and doctor visits across the district.|Product detailing|Doctor visits
B.Pharm fresher needed for territory planning. Meet monthly sales targets.|Territory planning|Sales targets
Staff Nurse — B.Sc Nursing or GNM. Wound dressing, catheterisation, NABH|Wound dressing|Catheterisation|NABH
Hospital hiring~Required: OT assistance and infection control.|OT assistance|Infection control
Junior advocate // legal notices, conveyancing and eCourts|Legal notices|Conveyancing|eCourts
LLB graduate for contract review and due diligence. Familiarity with SCC Online preferred.|Contract review|Due diligence|SCC Online
Nursery Teacher~- Phonics~- Storytelling~- Activity planning|Phonics|Storytelling|Activity planning
B.Ed. required. Prepare worksheets and follow child safety policies.|Worksheets|Child safety
Hotel vacancy! room service, food safety, table service|Room service|Food safety|Table service
Front desk associate for reservations. IDS software preferred.|Reservations|IDS Next
Office Assistant~Skills: document scanning, record keeping, typing|Document scanning|Record keeping|Typing
Freshers welcome for customer support and order processing. Evening shift.|Customer support|Order processing`;
const late = `Graduate developer — our team maintains a customer portal. You will pair with a mentor to fix defects, write unit tests and learn how to release small changes. We use Java, Git and PostgreSQL and welcome applications from final-year students.|Unit testing|Java|Git|PostgreSQL
Analyst / SQL + Tableau / build dashboards and clean data / freshers ok|SQL|Tableau|Data cleaning
Security desk~Required: incident response, network monitoring, Linux|Incident response|Network monitoring|Linux
IoT fresher needed. Read sensor data over I2C and send it using MQTT.|Internet of Things|I2C|MQTT
Substation apprentice. Assist with testing and commissioning of switchgear and relays.|Substation|Testing and commissioning|Switchgear|Relays
Plant team hiring // PID tuning, DCS, control valves|PID tuning|DCS|Control valves
Workshop graduate~- Read engineering drawings~- Check parts with vernier calipers|Engineering drawings|Vernier calipers
Mobility intern. Work on suspension design using CATIA and run stress analysis.|Suspension design|CATIA|Stress analysis
Survey team / total station / leveling / Auto CAD. Travel required.|Total station|Levelling|AutoCAD
Architect wanted. Produce working drawings and elevations in Revit.|Working drawings|Elevations|Revit
Graduate engineer for distillation unit. P&ID reading and Aspen HYSYS preferred.|Distillation|P&ID|Aspen HYSYS
Service opening. Equipment installation and user training at hospitals.|Equipment installation|User training
Field assistant to help with crop monitoring, irrigation planning and soil testing.|Crop monitoring|Irrigation planning|Soil testing
Test intern~Skills: Postman, API testing, bug tracking|Postman|API testing|Bug tracking
Chemistry graduate for sample preparation. Knowledge of UV visible spectroscopy essential.|Sample preparation|UV-Vis spectroscopy
Accounts desk : post entries in Tally and prepare invoices. Bank reconciliation every Friday.|Tally Prime|Invoicing|Bank reconciliation
People team / screen CVs and schedule interviews using Naukri|Resume screening|Interview scheduling|Naukri
Marketing assistant. Study consumer behavior and help with brand management.|Consumer behaviour|Brand management
Publishing trainee~- Copy editing~- Translation from Tamil into English|Copy editing|Translation|Tamil|English
Creator needed to shoot short videos. Edit reels in Cap Cut and handle YouTube Studio.|Reels|CapCut|YouTube Studio
Boutique intern. Pattern making, draping, fashion illustration. Work from studio.|Pattern making|Draping|Fashion illustration
Field role / visit doctors and track sales targets. Territory management preferred.|Doctor visits|Sales targets|Territory management
Ward opening. GNM or B.Sc Nursing. Record vital signs and assist with IV cannulation.|Vital signs|IV cannulation
Chambers seeks graduate for case briefs, court filing and legal research.|Case briefs|Court filings|Legal research
Primary school opening. Plan lessons, run phonics sessions and prepare a worksheet each week.|Lesson planning|Phonics|Worksheets
Front desk / room bookings / guest relations / Opera PMS|Reservations|Guest relations|Opera PMS
Admin fresher~- Data entry using Google Sheets~- Calendar management|Data entry|Google Sheets|Calendar management`;
for (const [name, rows] of Object.entries({ first, late })) {
  it(name + ' fresher adverts', () => {
    let total = 0, found = 0, extra = 0;
    const errors: string[] = [], other: string[] = [];
    for (const row of rows.split('\n')) {
      const [ad, ...want] = row.split('|');
      const job = assessJob('', ad.replaceAll('~', '\n'), '');
      const actual = job.missing.map(word => word.replace(/\p{Pd}/gu, '-'));
      other.push(...job.other);
      total += want.length;
      for (const skill of want) {
        if (actual.includes(skill)) found++;
        else errors.push(ad + ' missed ' + skill);
      }
      for (const word of actual) if (!want.includes(word)) {
        extra++;
        errors.push(ad + ' extra ' + word);
      }
    }
    console.log(name, total, found, extra, other, errors);
    expect(other).toEqual(name === 'first' ? [] : ['Plan lessons']);
    // Holdout is a benchmark. Preserve its human labels and record misses separately.
    expect(rows.split('\n')).toHaveLength(name === 'first' ? 54 : 27);
    expect(found).toBeGreaterThanOrEqual(name === 'first' ? total : 74);
    expect(extra).toBeLessThanOrEqual(name === 'first' ? 0 : 2);
  });
}

it('reads software, contacts and perks for what they are', () => {
  const design = assessJob('', 'Graphic Design Intern. Photoshop, Illustrator, Figma', '');
  expect(design.missing).toContain('Illustrator');
  expect(design.roles).not.toContain('Illustrator');
  expect(assessJob('', 'Illustrator wanted for a children’s magazine', '').roles).toEqual(['Illustrator']);
  expect(assessJob('', 'Contact HR on the number below', '').missing).toEqual([]);
  expect(assessJob('', 'Skills - patient handling, IV line, crash cart', '').other).toEqual(['patient handling', 'IV line', 'crash cart']);
  expect(assessJob('', 'Perks: free lunch, health insurance, gym', '').other).toEqual([]);
});
