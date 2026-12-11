export type Job = {
 id:string; source:string; title:string; company:string; location:string; workplace:string;
 employmentType:string; description:string; url:string; applyUrl:string; postedAt?:string;
 salary?:string; seniority?:string; sourceUrl?:string; remote?:boolean; tags?:string[];
};
export type CandidateProfile = {
 fullName:string; email:string; phone:string; location:string; headline:string; skills:string;
 experience:string; education:string; links:string; summary:string; projects:string; certifications:string; languages:string; achievements:string; resumeText:string; targetRoles:string;
 preferredLocations:string; minimumSalary:string;
};
export type TrackedApplication = {
 id:string; job:Job; status:"saved"|"prepared"|"applied"|"interview"|"rejected"|"offer";
 createdAt:string; updatedAt?:string; notes:string; confirmation?:string;
};
export type FormField = {
 id:string; label:string; type:string; value:string; required:boolean; sensitive:boolean;
 suggestedKey:string; options?:string[];
};
export const EMPTY_PROFILE:CandidateProfile = {
 fullName:"",email:"",phone:"",location:"",headline:"",skills:"",experience:"",education:"",
 links:"",summary:"",projects:"",certifications:"",languages:"",achievements:"",resumeText:"",targetRoles:"AI/ML Intern, Python Developer Intern, Data Science Intern",
 preferredLocations:"Tamil Nadu, India, Remote",minimumSalary:""
};