import Link from "next/link";
import RequestForm from "@/components/RequestForm";

export default function RequestPage() {
  return <><header><div className="container nav"><Link className="brand" href="/">Community Assistance Portal</Link><Link href="/">Home</Link></div></header><main className="container form-wrap"><h1>Request assistance</h1><p>Complete the form below. Fields marked by the browser as required must be completed.</p><RequestForm /></main></>;
}
