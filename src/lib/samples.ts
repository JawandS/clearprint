export interface SampleDraft {
  id: string;
  label: string;
  context: string;
  recommendedRegionId: string;
  recommendedReach: number;
  text: string;
}

export const SAMPLE_DRAFTS: SampleDraft[] = [
  {
    id: "transit-bond",
    label: "Transit Bond Mailer",
    context: "Municipal ballot measure",
    recommendedRegionId: "us-pa-erie",
    recommendedReach: 80,
    text: `Our municipal administration is proposing a comprehensive, multi-jurisdictional infrastructure modernization referendum designed to ameliorate chronic transit bottlenecks across underserved corridors. By leveraging federally matched capital appropriations alongside a modest, revenue-neutral reallocation of commercial parking surcharges, the initiative will systematically expedite bus rapid transit deployment, rehabilitate deteriorating arterial roadways, and incentivize sustainable multimodal commuting without precipitating an onerous property tax burden on residential stakeholders.`,
  },
  {
    id: "healthcare-oped",
    label: "Healthcare Policy Op-Ed",
    context: "State campaign messaging",
    recommendedRegionId: "us-mi-detroit",
    recommendedReach: 85,
    text: `Prescription drug affordability has deteriorated substantially over the past decade due to opaque pharmacy benefit manager rebates, monopolistic patent evergreening practices, and misaligned reimbursement structures across commercial insurance networks. Enacting statutory price-transparency mandates and establishing an independent prescription drug affordability board would empower state regulators to cap out-of-pocket insulin expenditures and institute enforceable upper payment limits on high-cost specialty pharmaceuticals.`,
  },
  {
    id: "fintech-launch",
    label: "Consumer Product Page",
    context: "Mass-market marketing copy",
    recommendedRegionId: "us-fl-miami-dade",
    recommendedReach: 80,
    text: `Consolidate your fragmented household liquidity within a unified, algorithmically optimized cash-management ecosystem engineered to maximize annualized yield while eliminating predatory overdraft penalties. Our automated treasury allocation protocol seamlessly partitions recurring payroll disbursements across FDIC-insured custodial vaults, delivering instantaneous liquidity access, transparent fee governance, and proactive cash-flow forecasting tailored to modern financial trajectories.`,
  },
  {
    id: "school-letter",
    label: "School Budget Letter",
    context: "Local district notice",
    recommendedRegionId: "us-wv-mcdowell",
    recommendedReach: 85,
    text: `Following an exhaustive fiscal audit conducted in collaboration with the county board of education, the district is implementing a phased operational restructuring to address structural deficit projections precipitated by expiring federal stabilization grants. Prioritizing instructional continuity, the proposed budget preserves foundational literacy interventionists and career-technical pathways while consolidating redundant administrative software procurements and non-essential central office expenditures.`,
  },
];
