import { ACTIONS, RESULTS } from '../data/bullets';

const EXTRA_ACTIONS = `added adjusted advised analysed analyzed applied audited balanced calculated catalogued carried checked
  cleaned collected compiled completed composed computed configured converted corrected counselled counseled crafted cut debated delivered
  demonstrated deployed documented drafted drew evaluated examined filed filmed found gathered graded grew grouped handled identified implemented
  increased indexed interpreted interviewed introduced investigated launched learned learnt mapped marketed mentored migrated modelled modeled
  monitored negotiated obtained observed packed performed photographed piloted presented processed programmed proofread proposed published
  raised read recommended reconciled recorded recruited reduced released reported represented resolved reviewed revised sampled screened
  selected served simulated solved sorted sourced spoke standardised standardized submitted summarised summarized synthesised synthesized
  tracked transcribed treated tuned used validated verified visualised visualized volunteered won worked`;

export const ACTION_WORDS = new Set([
  ...ACTIONS.flatMap(([past, ing]) => [past.toLowerCase(), ing]),
  ...RESULTS.map(r => r.past.toLowerCase().split(' ')[0]),
  ...EXTRA_ACTIONS.trim().split(/\s+/),
]);

export const NON_SPECIFIC_WORDS = new Set(`a an and are as at be been by for i in is it its me my of on or our some that the their them they this
  those to up was we were with work works worked you your various different stuff things using helped handled tasks via through
  during across against before after based which resulting help check find show test compare support make`.trim().split(/\s+/));

export const DETAIL_PHRASES = /\b(?:using|through|via|with|for|by|from|during|across|against|before|after|based on|so that|to help|to check|to find|to show|to test|to compare|to support|to make|resulting in|which|that|used by)\s+\S/iu;

export const OUTCOME_PHRASES = /\b(?:achieved|accepted|cut|delivered|distributed|earned|eliminated|found|improved|increased|published|raised|reduced|released|resolved|saved|selected|won)\b/iu;

/** Deliberate misspellings only. Regional spellings are left alone. */
export const TYPOS = new Map([
  ['achievment', 'achievement'], ['acheived', 'achieved'], ['acheivement', 'achievement'], ['adress', 'address'],
  ['analaysis', 'analysis'], ['assigment', 'assignment'], ['comittee', 'committee'],
  ['comunication', 'communication'], ['cordinated', 'coordinated'], ['delevoped', 'developed'], ['desgin', 'design'],
  ['devloped', 'developed'], ['developement', 'development'], ['documantation', 'documentation'], ['enviroment', 'environment'],
  ['excellant', 'excellent'], ['experiance', 'experience'], ['exprience', 'experience'], ['implimented', 'implemented'],
  ['improvment', 'improvement'], ['intership', 'internship'], ['knowlege', 'knowledge'], ['maintainance', 'maintenance'],
  ['mangement', 'management'], ['mesured', 'measured'], ['occured', 'occurred'], ['oppertunity', 'opportunity'],
  ['orgnaised', 'organised'], ['orgnaized', 'organized'], ['preperation', 'preparation'], ['presantation', 'presentation'],
  ['profesional', 'professional'], ['recieved', 'received'], ['relevent', 'relevant'], ['reserach', 'research'],
  ['responsability', 'responsibility'], ['responisble', 'responsible'], ['seperate', 'separate'], ['succesful', 'successful'],
  ['successfuly', 'successfully'], ['teh', 'the'], ['trobleshooting', 'troubleshooting'], ['volunter', 'volunteer'],
  ['accomodation', 'accommodation'], ['accomplisment', 'accomplishment'], ['accurracy', 'accuracy'],
  ['adminstration', 'administration'], ['applicaton', 'application'], ['assesment', 'assessment'],
  ['calibaration', 'calibration'], ['certfication', 'certification'], ['collabarated', 'collaborated'],
  ['computional', 'computational'], ['consistant', 'consistent'], ['constrution', 'construction'],
  ['contrubuted', 'contributed'], ['cooridnated', 'coordinated'], ['delievered', 'delivered'],
  ['demonstarted', 'demonstrated'], ['descripton', 'description'], ['detials', 'details'],
  ['effeciency', 'efficiency'], ['electornics', 'electronics'], ['engneering', 'engineering'],
  ['equiptment', 'equipment'], ['estimaton', 'estimation'], ['finanical', 'financial'],
  ['formualtion', 'formulation'], ['fuctional', 'functional'], ['intergrated', 'integrated'],
  ['manufaturing', 'manufacturing'], ['mechnical', 'mechanical'], ['mointored', 'monitored'],
  ['negotation', 'negotiation'], ['partcipated', 'participated'], ['perfromance', 'performance'],
  ['proccess', 'process'], ['procssed', 'processed'], ['profeciency', 'proficiency'],
  ['projetcs', 'projects'], ['publised', 'published'], ['reasearch', 'research'],
  ['reciepts', 'receipts'], ['requirments', 'requirements'], ['resloved', 'resolved'],
  ['saftey', 'safety'], ['soluton', 'solution'], ['statstical', 'statistical'],
  ['strucutral', 'structural'], ['supevised', 'supervised'], ['tehcnical', 'technical'],
  ['testng', 'testing'], ['tranee', 'trainee'], ['traning', 'training'],
  ['trasnlation', 'translation'], ['upadted', 'updated'], ['verifed', 'verified'],
]);
