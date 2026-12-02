export type GsnItemType = "goal" | "strategy" | "evidence" | "context";

export interface GsnNode {
  id: string;
  pillarId: string; // "P1" - "P7" | "top"
  type: GsnItemType;
  title: string;
  description: string;
  parentId?: string;
}

export interface GsnCustomNodeData {
  id: string;
  pillarId: string;
  type: GsnItemType;
  title: string;
  description: string;
}

export interface GsnTreeNode extends GsnNode {
  children: GsnTreeNode[];
}

export interface PillarSummary {
  id: string;
  name: string;
  standard: string;
}

export const PILLARS_SUMMARY: PillarSummary[] = [
  { id: "P1", name: "1. Safety Governance", standard: "SMS / ISO 26262-2" },
  { id: "P2", name: "2. Architecture", standard: "SysML / Redundancy" },
  { id: "P3", name: "3. Functional Safety", standard: "ISO 26262 / ASIL" },
  { id: "P4", name: "4. SOTIF", standard: "ISO 21448 / Scenarios" },
  { id: "P5", name: "5. Cybersecurity", standard: "ISO/SAE 21434 / TARA" },
  { id: "P6", name: "6. V&V", standard: "MIL / SIL / HIL / Track" },
  { id: "P7", name: "7. Operations & ODD", standard: "UL 4600 / Telemetry" },
];

export const PILLAR_COLUMNS: Record<string, number> = {
  P1: 50,
  P2: 320,
  P3: 590,
  P4: 860,
  P5: 1130,
  P6: 1400,
  P7: 1670,
};

export const INITIAL_GSN_NODES: GsnNode[] = [
  // Top Level
  {
    id: "G0",
    pillarId: "top",
    type: "goal",
    title: "G0: Overall Safety Goal",
    description: "System is acceptably safe to operate in defined ODD",
  },
  {
    id: "C0",
    pillarId: "top",
    type: "context",
    title: "C0: Context",
    description: "Target ODD & Operational Concept",
    parentId: "G0",
  },
  {
    id: "S0",
    pillarId: "top",
    type: "strategy",
    title: "S0: Strategy",
    description: "Decomposition into 7 Safety Pillars",
    parentId: "G0",
  },
  // Pillar 1: Safety Governance
  {
    id: "G1",
    pillarId: "P1",
    type: "goal",
    title: "G1: Safety Management",
    description: "Safety culture and processes comply with standards",
    parentId: "S0",
  },
  {
    id: "S1",
    pillarId: "P1",
    type: "strategy",
    title: "S1: Process Audit",
    description: "Audit organizational SMS and review gates",
    parentId: "G1",
  },
  {
    id: "G1_1",
    pillarId: "P1",
    type: "goal",
    title: "G1.1: Safety Culture",
    description: "Independent safety audit passed",
    parentId: "S1",
  },
  {
    id: "Sn1",
    pillarId: "P1",
    type: "evidence",
    title: "Sn1: SMS Audit Log",
    description: "Certified Assessment",
    parentId: "G1_1",
  },
  // Pillar 2: System Architecture
  {
    id: "G2",
    pillarId: "P2",
    type: "goal",
    title: "G2: Architecture",
    description: "Architecture satisfies safety and reliability targets",
    parentId: "S0",
  },
  {
    id: "S2",
    pillarId: "P2",
    type: "strategy",
    title: "S2: Decomposition",
    description: "Allocate safety mechanisms to subsystems",
    parentId: "G2",
  },
  {
    id: "G2_1",
    pillarId: "P2",
    type: "goal",
    title: "G2.1: Fault Isolation",
    description: "Redundant and fail-operational paths",
    parentId: "S2",
  },
  {
    id: "Sn2",
    pillarId: "P2",
    type: "evidence",
    title: "Sn2: Arch Specs",
    description: "SysML Models & Allocation Matrix",
    parentId: "G2_1",
  },
  // Pillar 3: Functional Safety
  {
    id: "G3",
    pillarId: "P3",
    type: "goal",
    title: "G3: Functional Safety",
    description: "Absence of unreasonable risk from E/E faults (ISO 26262)",
    parentId: "S0",
  },
  {
    id: "S3",
    pillarId: "P3",
    type: "strategy",
    title: "S3: Safety Lifecycle",
    description: "HARA and safety concept implementation",
    parentId: "G3",
  },
  {
    id: "G3_1",
    pillarId: "P3",
    type: "goal",
    title: "G3.1: ASIL Integrity",
    description: "Safety goals achieved with target metrics",
    parentId: "S3",
  },
  {
    id: "Sn3",
    pillarId: "P3",
    type: "evidence",
    title: "Sn3: Safety Dossier",
    description: "HARA & ASIL Verification",
    parentId: "G3_1",
  },
  // Pillar 4: SOTIF
  {
    id: "G4",
    pillarId: "P4",
    type: "goal",
    title: "G4: SOTIF Assurance",
    description: "Safe performance without operational insufficiencies (ISO 21448)",
    parentId: "S0",
  },
  {
    id: "S4",
    pillarId: "P4",
    type: "strategy",
    title: "S4: Scenario Analysis",
    description: "Trigger condition and edge case mitigation",
    parentId: "G4",
  },
  {
    id: "G4_1",
    pillarId: "P4",
    type: "goal",
    title: "G4.1: Perception Robustness",
    description: "Sensor limits validated across domains",
    parentId: "S4",
  },
  {
    id: "Sn4",
    pillarId: "P4",
    type: "evidence",
    title: "Sn4: SOTIF Records",
    description: "Trigger Analysis & Road Tests",
    parentId: "G4_1",
  },
  // Pillar 5: Cybersecurity
  {
    id: "G5",
    pillarId: "P5",
    type: "goal",
    title: "G5: Cybersecurity",
    description: "Vehicle assets resilient to cyber attacks (ISO/SAE 21434)",
    parentId: "S0",
  },
  {
    id: "S5",
    pillarId: "P5",
    type: "strategy",
    title: "S5: Threat Modeling",
    description: "TARA analysis and defensive cryptography",
    parentId: "G5",
  },
  {
    id: "G5_1",
    pillarId: "P5",
    type: "goal",
    title: "G5.1: Intrusion Defense",
    description: "Secure boot, encrypted bus and gateway filtering",
    parentId: "S5",
  },
  {
    id: "Sn5",
    pillarId: "P5",
    type: "evidence",
    title: "Sn5: TARA Evidence",
    description: "Penetration Testing Reports",
    parentId: "G5_1",
  },
  // Pillar 6: Verification & Validation
  {
    id: "G6",
    pillarId: "P6",
    type: "goal",
    title: "G6: Comprehensive V&V",
    description: "Multi-layer testing provides conclusive proof",
    parentId: "S0",
  },
  {
    id: "S6",
    pillarId: "P6",
    type: "strategy",
    title: "S6: Testing Pyramid",
    description: "Unit, SIL, HIL and closed-track testing",
    parentId: "G6",
  },
  {
    id: "G6_1",
    pillarId: "P6",
    type: "goal",
    title: "G6.1: Test Coverage",
    description: "Traceable requirements verified with passing suites",
    parentId: "S6",
  },
  {
    id: "Sn6",
    pillarId: "P6",
    type: "evidence",
    title: "Sn6: Test Suites",
    description: "CI/CD Logs & Test Reports",
    parentId: "G6_1",
  },
  // Pillar 7: Operations & ODD
  {
    id: "G7",
    pillarId: "P7",
    type: "goal",
    title: "G7: Operational Safety",
    description: "Continuous fleet monitoring and fail-safe fallback",
    parentId: "S0",
  },
  {
    id: "S7",
    pillarId: "P7",
    type: "strategy",
    title: "S7: Field Telemetry",
    description: "Safety Performance Indicators (SPI) tracking",
    parentId: "G7",
  },
  {
    id: "G7_1",
    pillarId: "P7",
    type: "goal",
    title: "G7.1: Safe Fallback",
    description: "Minimum risk maneuver (MRM) guaranteed on fault",
    parentId: "S7",
  },
  {
    id: "Sn7",
    pillarId: "P7",
    type: "evidence",
    title: "Sn7: Field Telemetry",
    description: "Incident Logs & Fleet Telemetry",
    parentId: "G7_1",
  },
];