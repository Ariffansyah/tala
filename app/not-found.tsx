import { Notice } from "@/components/Notice";

export default function NotFound() {
  return (
    <Notice title="There is no room here.">
      Check the code if you were joining a room. If nobody has used it yet, you can create a room
      with that code on the start page.
    </Notice>
  );
}
