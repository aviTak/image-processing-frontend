import { Section } from './Section.tsx';
import { BanIcon, CheckCircleIcon } from './icons.tsx';

/** Mirrors the checks the server actually runs, so the guidance never promises more than we enforce. */
export function Requirements() {
  return (
    <>
      <Section title="Photo Requirements" tone="good" icon={<CheckCircleIcon size={18} />} defaultOpen={false}>
        <ul className="bullets">
          <li>JPG, PNG or HEIC, with a reasonable file size and resolution.</li>
          <li>A single, clearly visible face, close enough to the camera.</li>
          <li>Sharp and in focus: the face should not be blurry.</li>
          <li>A variety of backgrounds, lighting and clothing.</li>
        </ul>
      </Section>
      <Section title="Photo Restrictions" tone="warn" icon={<BanIcon size={18} />} defaultOpen={false}>
        <ul className="bullets">
          <li>Group photos or photos where several people are clearly visible.</li>
          <li>Photos where your face is far away or very small in the frame.</li>
          <li>Blurry photos, or photos with no visible face.</li>
          <li>Near-duplicates of a photo you already uploaded.</li>
          <li>Very small or low-resolution images.</li>
        </ul>
      </Section>
    </>
  );
}
