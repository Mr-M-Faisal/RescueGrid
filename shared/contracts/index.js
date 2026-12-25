export const roles = {
  citizen: "Citizen",
  dispatcher: "Dispatcher",
  driver: "Driver",
  paramedic: "Paramedic",
  hospital: "Hospital admin",
  admin: "System admin",
};
export const areas = {
  "Canal Road": [73.13, 31.43],
  "Clock Tower": [73.079, 31.418],
  "D Ground": [73.11, 31.407],
  "University Road": [73.07, 31.44],
};
export const reviewOnly = ["Fire", "Industrial accident", "Flood"];
export const categories = [
  "Road collision",
  "Medical emergency",
  "Injury",
  ...reviewOnly,
];
export const hospitalServices = ["beds", "icu", "ventilators"];

export const bounds = [72.95, 31.3, 73.27, 31.56];

export const capabilities = {
  equipment: ["oxygen", "monitor", "extrication"],
  skills: ["basic", "advanced", "rescue"],
};

// One-hour targets. Every stored replay ends with one unobserved forecast.
export const demandWindow = {
  trainHours: 8 * 7 * 24,
  validationHours: 2 * 7 * 24,
  testHours: 7 * 24,
};

export const reportStatuses = [
  "Reported",
  "Verified",
  "Assigned",
  "Acknowledged",
  "En route",
  "At scene",
  "Referral pending",
  "Accepted",
  "Transporting",
  "At hospital",
  "Handover pending",
  "Completed",
  "Closed",
  "Response in progress",
];
export const reportConditions = ["Baseline", "Surge", "Closure", "Outage"];

export const escalationSeconds = 60;

export const serviceAreas = ["Citywide", "West", "East"];
export function covers(area, lng) {
  return (
    area === "Citywide" ||
    (area === "West" && lng < 73.1) ||
    (area === "East" && lng >= 73.1)
  );
}

export const dispatchPolicy = {
  target: 360,
  minimum: 720,
  penalty: 60,
  maxExtra: 90,
  matrixLimit: 50,
  jointLimit: 8,
  jobLimit: 12,
};
