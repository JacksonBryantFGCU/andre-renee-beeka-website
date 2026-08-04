import { Section } from "@/components/layout/Section";
import { NewsletterForm } from "@/components/forms/NewsletterForm";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { mailingListContent } from "@/data/home";

export function MailingList() {
  return (
    <Section
      innerClassName="text-center"
      spacing="lg"
      tone="blue"
      width="narrow"
    >
      <Eyebrow tone="dark">{mailingListContent.eyebrow}</Eyebrow>
      <Heading as="h2" className="mt-[14px]" size="section">
        {mailingListContent.title}
      </Heading>
      <NewsletterForm />
    </Section>
  );
}
