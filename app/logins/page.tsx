import Logins from "./logins";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <>
      <h1>Logins</h1>
      <p className="sub">
        Bot ka Chrome alag hai, isliye LinkedIn / Naukri ka login yahan ek baar dena padta hai. Login yahin se de sakta hai, Mac ke paas hone ki zaroorat nahi.
      </p>
      <Logins />
    </>
  );
}
