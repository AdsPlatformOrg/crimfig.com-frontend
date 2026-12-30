"use client";
import { ImagePreparation } from "./ImagePreparation";
import {AdSizePolicy,type AdSizeMode} from './AdSizePolicy';
import { useDialog } from "../../lib/use-dialog";
import { adsApi } from '../../lib/ads-api-client';
import type { ReplaceCreativeInput } from '@crimfig/api-client/src/ads-operations';

import React, { useState } from "react";
import { X, RefreshCw } from "lucide-react";
import { ActionFeedback } from "@/components/ui/action-feedback";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { AdType } from "../../lib/campaigns-api";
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
  const panel = useDialog(isOpen && Boolean(creative), () => {
    if (!isSubmitting) onClose();
  });

  if (!isOpen || !creative) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      if (!mediaAssetId) throw new Error("Upload a prepared replacement image before submitting.");
      const payload: ReplaceCreativeInput = {
        expectedRevision: creative.expectedRevision ?? 1,
        expectedUpdatedAt: creative.expectedUpdatedAt,
        requestId: crypto.randomUUID(),
        headline: headline.trim() || undefined,
        bodyText: bodyText.trim() || undefined,
        ctaText: ctaText.trim() || undefined,
        destinationUrl,
        adType: "image",
        adFormat: preparedFormat,
        mediaAssetId,
        sizePolicy,allowedPresetIds,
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
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(4px)",
        zIndex: 1300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        boxSizing: "border-box",
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={creative.createInStack ? "Add creative" : "Replace creative"}
        tabIndex={-1}
        style={{
          width: "100%",
          boxSizing: "border-box",
          maxWidth: "540px",
          borderRadius: "16px",
          backgroundColor: "var(--bg-elevated)",
          border: "1px solid var(--border-subtle)",
          boxShadow: "var(--shadow-xl)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          maxHeight: "100%",
          overflowWrap: "anywhere",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <RefreshCw
              style={{ width: 18, height: 18, color: "var(--color-crimson)" }}
            />
            <h3
              style={{
                fontSize: "16px",
                fontWeight: 700,
                color: "var(--text-primary)",
                margin: 0,
              }}
            >
              {creative.createInStack ? "Add creative" : "Replace creative"}
            </h3>
          </div>
          <Button
            type="button"
            aria-label={creative.createInStack ? "Close add creative dialog" : "Close replacement dialog"}
            variant="ghost"
            size="icon"
            onClick={onClose}
            disabled={isSubmitting}
          >
            <X style={{ width: 18, height: 18 }} />
          </Button>
        </div>

        {/* Content & Form */}
        <form
          onSubmit={handleSubmit}
          style={{
            overflowY: "auto",
            minHeight: 0,
            padding: "24px",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <ActionFeedback variant={creative.rejectionReason ? "warning" : "info"} title={creative.rejectionReason ? "Moderation Feedback" : "Reviewed first"}>
            {creative.rejectionReason ||
              (creative.keepsRunning ? `Your current ad keeps running while the new version is reviewed. ${REVIEW_TIME} If the new version is rejected, your current ad stays.`
                : creative.live || creative.createInStack ? `We review this ad before it can run. ${REVIEW_TIME}` : "Provide a compliant replacement creative for review.")}
          </ActionFeedback>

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

          {error && <ActionFeedback variant="destructive" title={error} />}

          {/* Form Actions */}
          <div
            style={{
              paddingTop: "16px",
              borderTop: "1px solid var(--border-subtle)",
              display: "flex",
              justifyContent: "flex-end",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
              <RefreshCw size={16} aria-hidden="true" />
              {isSubmitting ? "Submitting…" : creative.createInStack ? "Submit new creative for review" : "Submit replacement for review"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
