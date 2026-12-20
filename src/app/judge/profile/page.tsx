import { PageHeader } from "@/components/ui/primitives";
import { ProfileEditor } from "@/components/shared/profile-editor";

export default function JudgeProfilePage() {
  return (
    <div>
      <PageHeader eyebrow="Account" title="Judge Profile" description="Manage your judge credentials and bio." />
      <ProfileEditor />
    </div>
  );
}
