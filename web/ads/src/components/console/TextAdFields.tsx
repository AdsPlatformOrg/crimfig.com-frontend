'use client';

import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { countLetters, type TextAdRules, type TextAdWords } from '../../lib/text-ads';
import { TextAdPreview } from './TextAdPreview';

function left(text: string, max: number) {
  const count = countLetters(text);
  return count > max ? `${count - max} too many. Up to ${max} letters.` : `${count} of ${max} letters`;
}

/** The words of a text ad, with a live preview. */
export function TextAdFields({ value, rules, onChange }: { value: TextAdWords; rules: TextAdRules; onChange: (change: Partial<TextAdWords>) => void }) {
  return <>
    <Field label="Headline" required hint={left(value.headline, rules.headlineMax)}>
      <Input data-required="text-headline" dir="auto" required value={value.headline} aria-invalid={countLetters(value.headline) > rules.headlineMax || undefined}
        onChange={event => onChange({ headline: event.target.value })} />
    </Field>
    <Field label="Text" hint={`Optional. ${left(value.bodyText, rules.bodyMax)}. Small sizes leave it out.`}>
      <Textarea dir="auto" rows={2} value={value.bodyText} aria-invalid={countLetters(value.bodyText) > rules.bodyMax || undefined}
        onChange={event => onChange({ bodyText: event.target.value })} />
    </Field>
    <Field label="Button"><Select value={rules.buttons.includes(value.ctaText) ? value.ctaText : rules.buttons[0]} onChange={event => onChange({ ctaText: event.target.value })}>
      {rules.buttons.map(button => <option key={button} value={button}>{button}</option>)}
    </Select></Field>
    <Field label="Website link" required hint="Starts with https://. Your website name shows on the ad.">
      <Input data-required="destination" type="url" required value={value.destinationUrl} placeholder="https://" onChange={event => onChange({ destinationUrl: event.target.value })} />
    </Field>
    <TextAdPreview ad={{ ...value, headline: value.headline.trim() || 'Your headline', ctaText: rules.buttons.includes(value.ctaText) ? value.ctaText : rules.buttons[0] }} />
  </>;
}
