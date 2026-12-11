import { capitalize, localMobile, VEHICLE_TYPE_LABEL } from "../../utils";

// Label/value lists for <InfoSection>, shared by the application and sticker record pages.

// Admin view of `application.applicant` (docs/API.md "The application object").
export function applicantFields(applicant) {
  const a = applicant ?? {};
  const roleDetails =
    a.role === "faculty"
      ? [
          { label: "Department", value: a.department },
          { label: "Position", value: a.position },
        ]
      : [
          { label: "Program", value: a.program },
          { label: "Year level", value: a.yearLevel },
        ];
  return [
    { label: "Full name", value: a.fullName },
    { label: "ID number", value: a.schoolId },
    { label: "Email", value: a.email, href: a.email ? `mailto:${a.email}` : undefined },
    { label: "Mobile", value: localMobile(a.contactNumber) },
    { label: "Role", value: a.role ? capitalize(a.role) : "" },
    ...roleDetails,
    { label: "Driver's licence no.", value: a.licenseNumber },
    { label: "Role confirmed", value: a.roleVerified === false ? "No, waiting for HR check" : "Yes" },
  ];
}

// `application.vehicle`
export function vehicleFields(vehicle) {
  const v = vehicle ?? {};
  return [
    { label: "Plate number", value: v.plateNumber },
    { label: "Type", value: VEHICLE_TYPE_LABEL[v.type] ?? v.type },
    { label: "Make", value: v.make },
    { label: "Model", value: v.model },
    { label: "Color", value: v.color },
  ];
}
