"use client";
import { ImagePreparation } from "./ImagePreparation";
import {AdSizePolicy,type AdSizeMode} from './AdSizePolicy';
import { adsApi } from '../../lib/ads-api-client';
import type { ReplaceCreativeInput } from '@crimfig/api-client/src/ads-operations';

import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { ActionFeedback } from "@/components/ui/action-feedback";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { textAdProblem, type TextAdRules } from "../../lib/text-ads";
import { TextAdFields } from "./TextAdFields";
import type { AdType } from "../../lib/campaigns-api";
import { Modal } from "../../../../../shared/ui/modal/Modal";
import { REVIEW_TIME } from "../../lib/campaign-editor";

interface CreativeToReplace {
  sizePolicy?:AdSizeMode;
  allowedPresetIds?:string|null;
  id: string;
  campaignId: string;
  expectedRevision?: number;
  expectedUpdatedAt?: string;
  live?: boolean;
  /** An approved version stays live while this one is reviewed. */
  keepsRunning?: boolean;
  createInStack?: string;
  headline?: string | null;
  bodyText?: string | null;
  ctaText?: string | null;
  destinationUrl: string;
  imageUrl?: string;
  videoUrl?: string;
  adType?: AdType;
  adFormat?: "banner" | "card" | "video" | "interstitial";
  mediaFormat?: "image" | "gif" | "video";
  mediaAssetId?: string;
  imageSpecs?: {width:number;height:number;bytes:number;mimeType?:string};
  rejectionReason?: string;
}

interface ReplaceCreativeModalProps {
  isOpen: boolean;
  onClose: () => void;
  creative: CreativeToReplace | null;
  onReplaceSuccess: (updated: any) => void;
}

export function ReplaceCreativeModal({
  isOpen,
  onClose,
  creative,
  onReplaceSuccess,
}: ReplaceCreativeModalProps) {
  const [headline, setHeadline] = useState(creative?.headline || "");
  const [bodyText, setBodyText] = useState(creative?.bodyText || "");
  const [ctaText, setCtaText] = useState(creative?.ctaText || "");
  const [destinationUrl, setDestinationUrl] = useState(
    creative?.destinationUrl || "",
  );
  const isExistingImage = creative?.adType === 'image' || (!creative?.adType && Boolean(creative?.imageUrl));
  const [mediaAssetId, setMediaAssetId] = useState<string | undefined>(isExistingImage ? creative?.mediaAssetId : undefined);
  const [mediaUrl, setMediaUrl] = useState(isExistingImage ? creative?.imageUrl || '' : '');
  const [preparedFormat, setPreparedFormat] = useState<"card" | "banner">(
    creative?.adFormat === "banner" ? "banner" : "card",
  );
  const [sizePolicy,setSizePolicy]=useState<AdSizeMode>(creative?.sizePolicy??(creative?.createInStack?'dynamic':'legacy'));
  const [allowedPresetIds,setAllowedPresetIds]=useState<string[]>(()=>{try{return JSON.parse(creative?.allowedPresetIds??'[]');}catch{return [];}});
  const [imageInfo,setImageInfo]=useState(creative?.imageSpecs);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imageLabelId = React.useId();
  const isText = creative?.adType === 'text';
  const [textRules, setTextRules] = useState<TextAdRules | null>(null);
  useEffect(() => {
    if (!isOpen || !isText) return;
    let active = true;
    adsApi().capabilities().then(value => { if (active) setTextRules(value.textAds ?? null); }).catch(() => {});
    return () => { active = false; };
  }, [isOpen, isText]);
  // While text ads are closed, an old text ad can only be replaced with an image.
  const words = isText && textRules ? { headline, bodyText, ctaText, destinationUrl } : null;

  if (!isOpen || !creative) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const problem = words && textRules && textAdProblem(words, textRules);
      if (problem) throw new Error(problem);
      if (!words && !mediaAssetId) throw new Error("Upload a prepared replacement image before submitting.");
      const payload: ReplaceCreativeInput = {
        expectedRevision: creative.expectedRevision ?? 1,
        expectedUpdatedAt: creative.expectedUpdatedAt,
        requestId: crypto.randomUUID(),
        ...(words && textRules ? {
          headline, bodyText, destinationUrl,
          ctaText: textRules.buttons.includes(ctaText) ? ctaText : textRules.buttons[0],
          adType: "text" as const,
        } : {
          headline: headline.trim() || undefined,
          bodyText: bodyText.trim() || undefined,
          ctaText: ctaText.trim() || undefined,
          destinationUrl,
          adType: "image" as const,
          adFormat: preparedFormat,
          mediaAssetId,
          sizePolicy,allowedPresetIds,
        }),
      };

      const updated = creative.createInStack
        ? await adsApi().liveCreativeAddition(creative.campaignId,{...payload,adStackId:creative.createInStack,destinationUrl,adType:'image',adFormat:preparedFormat})
        : creative.live
          ? await adsApi().liveCreativeReplacement(creative.campaignId,creative.id,payload)
          : await adsApi().replaceCreative(creative.id,payload);
      if (!updated.id)
        throw new Error("Replacement could not be confirmed.");
      onReplaceSuccess(updated);
      onClose();
    } catch (err: any) {
      setError(
        err instanceof Error
          ? err.message
          : "Replacement could not be confirmed.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onOpenChange={open => { if (!open) onClose(); }}
      title={creative.createInStack ? "Add creative" : "Replace creative"}
      closeLabel={creative.createInStack ? "Close add creative dialog" : "Close replacement dialog"}
      busy={isSubmitting}
      unsaved
      onSubmit={handleSubmit}
      message={error && <ActionFeedback variant="destructive" title={error} />}
      footer={<>
        <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
          <RefreshCw size={16} aria-hidden="true" />
          {isSubmitting ? "Submitting…" : creative.createInStack ? "Submit new creative for review" : "Submit replacement for review"}
        </Button>
      </>}
    >
      <ActionFeedback variant={creative.rejectionReason ? "warning" : "info"} title={creative.rejectionReason ? "Moderation Feedback" : "Reviewed first"}>
        {creative.rejectionReason ||
          (creative.keepsRunning ? `Your current ad keeps running while the new version is reviewed. ${REVIEW_TIME} If the new version is rejected, your current ad stays.`
            : creative.live || creative.createInStack ? `We review this ad before it can run. ${REVIEW_TIME}` : "Provide a compliant replacement creative for review.")}
      </ActionFeedback>

      {words && textRules ? <TextAdFields value={words} rules={textRules} onChange={change => {
        if (change.headline !== undefined) setHeadline(change.headline);
        if (change.bodyText !== undefined) setBodyText(change.bodyText);
        if (change.ctaText !== undefined) setCtaText(change.ctaText);
        if (change.destinationUrl !== undefined) setDestinationUrl(change.destinationUrl);
      }} /> : <>
      <AdSizePolicy value={sizePolicy} selected={allowedPresetIds} image={imageInfo} onChange={(mode,ids)=>{setSizePolicy(mode);setAllowedPresetIds(ids);}} />
      <div className="cf-field" role="group" aria-labelledby={imageLabelId}>
        <span id={imageLabelId} className="cf-field-label">Replacement image</span>
        <ImagePreparation
          approvedSizesOnly={sizePolicy!=='legacy'}
          currentUrl={mediaUrl} currentSpecs={isExistingImage ? creative.imageSpecs : undefined}
          onUploaded={(asset) => {
            setMediaAssetId(asset.assetId);
            setMediaUrl(asset.cdnUrl);
            setPreparedFormat(asset.adFormat);
            setImageInfo({width:asset.width,height:asset.height,bytes:asset.bytes,mimeType:asset.mimeType});
          }}
        />
      </div>

      <Field label="Headline" hint="Optional. Up to 100 characters.">
        <Input type="text" maxLength={100} value={headline} onChange={(e) => setHeadline(e.target.value)} />
      </Field>
      <Field label="Click Destination URL">
        <Input type="url" required value={destinationUrl} onChange={(e) => setDestinationUrl(e.target.value)} />
      </Field>
      <Field label="Call-to-Action (CTA) Button Text">
        <Input type="text" value={ctaText} onChange={(e) => setCtaText(e.target.value)} />
      </Field>
      </>}
    </Modal>
  );
}
