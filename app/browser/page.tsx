import Viewer from "./viewer";

export const metadata = { title: "Browser · Job App" };

export default function BrowserPage() {
  return (
    <main>
      <h1>Browser</h1>
      <p className="muted">
        Bot ka Chrome yahin dikhta hai, Mac par koi window nahi khulti. Login maange to yahin click karke type karo.
        Bot run nahi chal raha ho to &quot;Login browser kholo&quot; dabao, login karo, phir &quot;Save &amp; band karo&quot;.
      </p>
      <Viewer />
    </main>
  );
}
