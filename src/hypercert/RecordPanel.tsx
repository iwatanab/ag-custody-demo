/**
 * The protocol facts of a record: its AT-URI, then on request its CID,
 * collection, record key and repo, and the record itself as JSON, as it would
 * be stored. Folded by default: most visits need the record, not its address.
 */
import { useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";

import { atoms as a, useTheme } from "#/alf";
import { Button, ButtonIcon, ButtonText } from "#/components/Button";
import { Check, Code, Copy, Record as RecordIcon } from "#/components/icons";
import { InlineLink } from "#/components/Link";
import { Text } from "#/components/Typography";
import { AccountChip } from "#/hypercert/RecordChip";
import { Section } from "#/hypercert/Section";
import { PropertyRow, Json } from "#/hypercert/Value";
import { recordType } from "#/lexicon";
import { type AtRecord, lexiconHref, parseAtUri } from "#/lib/at";

function Copyable({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  const [done, setDone] = useState(false);
  return (
    <View style={[a.flex_row, a.align_start, a.gap_xs]}>
      <Text mono selectable style={[a.text_sm, a.flex_1, { minWidth: 0 }]}>
        {value}
      </Text>
      <Button
        label={`Copy ${label}`}
        size="tiny"
        variant="ghost"
        color="secondary"
        shape="square"
        onPress={() => {
          Clipboard.setStringAsync(value).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          });
        }}
      >
        <ButtonIcon icon={done ? Check : Copy} />
      </Button>
      {done && (
        <Text style={[a.text_xs, t.atoms.text_contrast_medium, a.sr_only]}>
          Copied
        </Text>
      )}
    </View>
  );
}

export function RecordPanel({ record }: { record: AtRecord }) {
  const t = useTheme();
  const [json, setJson] = useState(false);
  const [more, setMore] = useState(false);
  const { repo, collection, rkey } = parseAtUri(record.uri);
  const type = recordType(collection);
  return (
    <Section title="Record" icon={RecordIcon}>
      <View style={[a.gap_md]}>
        <PropertyRow
          name="uri"
          description="The record's AT-URI: repo, collection and record key."
        >
          <Copyable value={record.uri} label="AT-URI" />
        </PropertyRow>
        {more && (
          <>
            <PropertyRow
              name="cid"
              description="The content identifier: a hash of the record's DAG-CBOR encoding."
            >
              <Copyable value={record.cid} label="CID" />
            </PropertyRow>
            <PropertyRow name="repo">
              <AccountChip did={repo} />
            </PropertyRow>
            <PropertyRow name="collection">
              <InlineLink
                to={lexiconHref(collection)}
                mono
                style={[a.text_sm, { lineHeight: 24 }]}
              >
                {collection}
              </InlineLink>
            </PropertyRow>
            <PropertyRow
              name="rkey"
              description={type ? `Record key type: ${type.key}` : undefined}
            >
              <Text mono selectable style={[a.text_sm]}>
                {rkey}
                <Text style={[a.text_xs, t.atoms.text_contrast_medium]}>
                  {type ? `  (${type.key})` : ""}
                </Text>
              </Text>
            </PropertyRow>
          </>
        )}
      </View>
      <View style={[a.flex_row, a.flex_wrap, a.gap_sm]}>
        <Button
          label={
            more
              ? "Hide the CID, repo, collection and record key"
              : "Show the CID, repo, collection and record key"
          }
          size="small"
          variant="solid"
          color="secondary"
          onPress={() => setMore((v) => !v)}
        >
          <ButtonText>{more ? "Show less" : "Show more"}</ButtonText>
        </Button>
        <Button
          label={json ? "Hide JSON" : "Show JSON"}
          size="small"
          variant="solid"
          color="secondary"
          onPress={() => setJson((v) => !v)}
        >
          <ButtonIcon icon={Code} />
          <ButtonText>{json ? "Hide JSON" : "Show JSON"}</ButtonText>
        </Button>
      </View>
      {json && (
        <View
          style={[
            a.rounded_md,
            a.p_md,
            t.atoms.bg_contrast_25,
            a.border,
            t.atoms.border_contrast_low,
          ]}
        >
          <Json value={record.value} />
        </View>
      )}
    </Section>
  );
}
