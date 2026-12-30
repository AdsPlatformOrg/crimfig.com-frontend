'use client';
import {Checkbox} from '@/components/ui/checkbox';
import {RadioGroup} from '@/components/ui/radio-group';
import {useId} from 'react';
import {houseSampleCatalog} from '../../lib/house-samples';
import {HouseSizeSamples} from './HouseSizeSamples';
export type AdSizeMode='legacy'|'dynamic'|'single'|'selected';
export function AdSizePolicy({value,selected=[],image,onChange,context='advertiser',maxWidth,maxHeight}:{value:AdSizeMode;selected?:string[];context?:'advertiser'|'publisher';maxWidth?:number|null;maxHeight?:number|null;image?:{width:number;height:number;bytes:number};onChange:(value:AdSizeMode,ids:string[])=>void}){
  const fieldId=useId();
  const choosing=value==='single'||value==='selected';
  const presets=houseSampleCatalog.assets.filter(item=>item.family===houseSampleCatalog.families[0]);
  const matches=presets.filter(item=>image&&image.bytes<=250000&&image.width>=item.width&&image.height>=item.height&&Math.abs(image.width/image.height-item.width/item.height)<=.01);
  return <section style={{display:'grid',gap:'12px',minWidth:0}} aria-label="Ad size policy">
    <RadioGroup legend="Ad sizes" name={`${fieldId}-mode`} value={choosing?'selected':value} onValueChange={mode=>onChange(mode as AdSizeMode,mode==='dynamic'?[]:selected)} options={[
      {value:'dynamic',label:context==='publisher'?'Automatic size (recommended)':'Dynamic Ad',hint:context==='publisher'?'We pick an ad that fits the width of your space.':'Uses the compatible approved sizes your image supports. Supply another creative for a different shape.'},
      context==='publisher'
        ? {value:'selected',label:'Choose sizes myself',hint:'Pick one or more sizes.'}
        : {value:'selected',label:'Selected Sizes',hint:'Choose one or more approved sizes yourself.'},
    ]} />
    {value==='legacy'&&<p>Existing size policy retained. Choose a new policy only if you want to change this ad.</p>}
    {choosing&&<fieldset style={{border:0,padding:0,minWidth:0}}><legend className="cf-field-label">{context==='publisher'?'Sizes':'Approved sizes'}</legend><div style={{display:'flex',flexWrap:'wrap',columnGap:'20px'}}>{presets.map(item=><Checkbox key={item.preset} name={fieldId} checked={selected.includes(item.preset)} onChange={event=>onChange('selected',event.target.checked?[...selected,item.preset]:selected.filter(id=>id!==item.preset))} label={`${item.width} × ${item.height}`}/>)}</div></fieldset>}
    {image&&<p className="cf-field-hint">{matches.length?`Source dimensions match: ${matches.map(item=>`${item.width} × ${item.height}`).join(', ')}. Final eligibility is validated when saving.`:'This image does not match an approved display size within the delivery byte limit.'}</p>}
    {value!=='dynamic'&&<HouseSizeSamples context={context} allowedPresets={choosing?selected:[]} maxWidth={maxWidth} maxHeight={maxHeight} />}
  </section>;
}
