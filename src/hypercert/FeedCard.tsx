/**
 * Timeline items, laid out as Bluesky lays out a post: the author's avatar,
 * then who and when, what the record is and says, what it is about (as a
 * quoted record), the answer it waits for, the action bar, and the answers it
 * has had. A group shows a run of records by one account as one item, with
 * the chart or map that sums them.
 *
 * Links never nest: the avatar, the record, the quoted record and each
 * control are siblings.
 */
import { type ReactNode, useState } from "react";
import { View } from "react-native";

import { atoms as a, useGutters, useTheme } from "#/alf";
import { Avatar } from "#/components/Avatar";
import { Button, ButtonIcon, ButtonText } from "#/components/Button";
import {
  ChevronDown,
  CircleCheck,
  CircleX,
  Repost,
  typeIcon,
} from "#/components/icons";
import { InlineLink, Link } from "#/components/Link";
import { MapPreview } from "#/components/Map";
import { useToast } from "#/components/Toast";
import { Text } from "#/components/Typography";
import { ActionBar } from "#/hypercert/ActionBar";
import { RecordBody } from "#/hypercert/bodies";
import { locationShapes } from "#/hypercert/Geometry";
import { Banner } from "#/hypercert/Hero";
import { seriesSummary, SeriesChart } from "#/hypercert/MeasurementSeries";
import { PeriodText } from "#/hypercert/Period";
import {
  answerOf,
  askOf,
  awaits,
  ResponseControls,
} from "#/hypercert/Responses";
import { headline } from "#/hypercert/summary";
import { AnswerLines, answerIsYes, answerWord } from "#/hypercert/Thread";
import { typeName } from "#/lexicon";
import { accountHref, type AtRecord, parseAtUri, recordHref } from "#/lib/at";
import { type FeedItem } from "#/lib/feed";
import { formatDate, formatNumber, formatRelative } from "#/lib/format";
import { mentions } from "#/lib/repo";
import { locationsIn, metricGroups, valueByLocation } from "#/lib/scope";
import { type Store, useStore } from "#/state/store";

const ABOUT = ["subject", "subjects", "for", "badgeAward"];
const MEASUREMENT = "org.hypercerts.context.measurement";
const LOCATION = "app.certified.location";
const CLAIM = "org.hypercerts.claim.activity";
const ACK = "org.hypercerts.context.acknowledgement";

/** The record a record is about: its subject, subjects, `for` or badge award. */
export function aboutOf(
  record: AtRecord,
  store: Pick<Store, "get">,
): AtRecord | undefined {
  const found = mentions(record.value)
    .filter((m) => ABOUT.includes(m.path.split(".")[0]))
    .sort(
      (x, y) =>
        ABOUT.indexOf(x.path.split(".")[0]) -
        ABOUT.indexOf(y.path.split(".")[0]),
    );
  for (const m of found) {
    const r = store.get(m.target);
    if (r && r.uri !== record.uri) return r;
  }
  return undefined;
}

function Meta({ repo, at }: { repo: string; at?: string }) {
  const t = useTheme();
  const store = useStore();
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <Text
        style={[
          a.text_md,
          a.font_semi_bold,
          { flexShrink: 0, maxWidth: "72%" },
        ]}
        numberOfLines={1}
      >
        {store.displayName(repo)}
      </Text>
      <Text
        style={[a.text_md, t.atoms.text_contrast_medium, { flexShrink: 10 }]}
        numberOfLines={1}
      >
        @{store.handle(repo)}
      </Text>
      {at ? (
        <Text
          style={[a.text_md, t.atoms.text_contrast_medium, a.flex_shrink_0]}
          numberOfLines={1}
          accessibilityLabel={formatDate(at)}
        >
          · {formatRelative(at)}
        </Text>
      ) : null}
    </View>
  );
}

function TypeLine({
  collection,
  count,
}: {
  collection: string;
  count?: number;
}) {
  const t = useTheme();
  const Icon = typeIcon(collection);
  return (
    <View style={[a.flex_row, a.align_center, a.gap_xs]}>
      <Icon size="xs" style={t.atoms.text_contrast_medium} />
      <Text
        style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}
        numberOfLines={1}
      >
        {count
          ? `${count} ${typeName(collection, count).toLowerCase()}`
          : typeName(collection)}
      </Text>
    </View>
  );
}

function AuthorAvatar({ repo }: { repo: string }) {
  const store = useStore();
  return (
    <Link
      to={accountHref(repo)}
      label={store.displayName(repo)}
      style={[a.rounded_full, a.self_start]}
    >
      <Avatar
        image={store.profile(repo)?.value.avatar}
        size={42}
        colorKey={repo}
        name={store.displayName(repo)}
      />
    </Link>
  );
}

/** The text of an activity claim in a timeline: title, short description, period, image. */
function ClaimBody({ record }: { record: AtRecord }) {
  const t = useTheme();
  const v = record.value;
  return (
    <View style={[a.gap_xs]}>
      <Text
        style={[a.text_lg, a.font_semi_bold, a.leading_snug]}
        numberOfLines={3}
      >
        {v.title}
      </Text>
      {v.shortDescription ? (
        <Text
          style={[a.text_md, a.leading_snug, t.atoms.text_contrast_high]}
          numberOfLines={4}
        >
          {v.shortDescription}
        </Text>
      ) : null}
      {v.startDate || v.endDate ? (
        <PeriodText startDate={v.startDate} endDate={v.endDate} />
      ) : null}
    </View>
  );
}

/** A record another one is about, quoted: who wrote it, its type, its headline. */
export function QuotedRecord({ record }: { record: AtRecord }) {
  const t = useTheme();
  const store = useStore();
  const { repo, collection } = parseAtUri(record.uri);
  const Icon = typeIcon(collection);
  const mine = repo === store.viewer;
  return (
    <Link
      to={recordHref(record.uri)}
      label={`About ${mine ? "your" : `${store.displayName(repo)}'s`} ${typeName(collection).toLowerCase()}: ${headline(record)}`}
      style={[
        a.p_sm,
        a.rounded_md,
        a.border,
        t.atoms.border_contrast_low,
        a.gap_2xs,
      ]}
      hoverStyle={t.atoms.bg_contrast_25}
    >
      <View style={[a.flex_row, a.align_center, a.gap_xs]}>
        <Icon size="xs" style={t.atoms.text_contrast_medium} />
        <Text
          style={[a.text_xs, t.atoms.text_contrast_medium, a.flex_shrink]}
          numberOfLines={1}
        >
          {mine ? "Your" : `${store.displayName(repo)} ·`}{" "}
          {typeName(collection).toLowerCase()}
        </Text>
      </View>
      <Text
        style={[a.text_sm, a.font_semi_bold, a.leading_snug]}
        numberOfLines={2}
      >
        {headline(record)}
      </Text>
    </Link>
  );
}

function Row({ first, children }: { first?: boolean; children: ReactNode }) {
  const t = useTheme();
  const gutters = useGutters([0, "base"]);
  return (
    <View
      style={[
        gutters,
        a.py_md,
        a.gap_xs,
        !first && [a.border_t, t.atoms.border_contrast_low],
      ]}
    >
      {children}
    </View>
  );
}

export function FeedRecordCard({
  record,
  first,
  repostedBy,
}: {
  record: AtRecord;
  first?: boolean;
  repostedBy?: AtRecord;
}) {
  const t = useTheme();
  const store = useStore();
  const { repo, collection } = parseAtUri(record.uri);
  const about = collection === ACK ? undefined : aboutOf(record, store);
  const ask = askOf(record, store);
  const waiting = ask && awaits(record, store) && !answerOf(ask, store);
  const reposter = repostedBy ? parseAtUri(repostedBy.uri).repo : undefined;
  return (
    <Row first={first}>
      {reposter ? (
        <View
          style={[a.flex_row, a.align_center, a.gap_xs, { paddingLeft: 30 }]}
        >
          <Repost size="xs" style={t.atoms.text_contrast_medium} />
          <Text
            style={[a.text_sm, a.font_medium, t.atoms.text_contrast_medium]}
            numberOfLines={1}
          >
            Reposted by{" "}
            <InlineLink
              to={accountHref(reposter)}
              style={[
                a.text_sm,
                a.font_semi_bold,
                t.atoms.text_contrast_medium,
              ]}
            >
              {reposter === store.viewer ? "you" : store.displayName(reposter)}
            </InlineLink>
          </Text>
        </View>
      ) : null}
      <View style={[a.flex_row, a.gap_md]}>
        <AuthorAvatar repo={repo} />
        <View style={[a.flex_1, a.gap_sm, { minWidth: 0 }]}>
          <Link
            to={recordHref(record.uri)}
            label={`${typeName(collection)} by ${store.displayName(repo)}: ${headline(record)}`}
            style={[a.gap_xs, a.rounded_sm, { margin: -4, padding: 4 }]}
            hoverStyle={t.atoms.bg_contrast_25}
          >
            <Meta repo={repo} at={record.value.createdAt} />
            <TypeLine collection={collection} />
            {collection === CLAIM ? (
              <ClaimBody record={record} />
            ) : (
              <RecordBody record={record} />
            )}
          </Link>
          {collection === CLAIM && record.value.image ? (
            <Banner image={record.value.image} maxRatio={2.4} minRatio={1.6} />
          ) : null}
          {about ? <QuotedRecord record={about} /> : null}
          {waiting ? (
            <ResponseControls record={record} compact comment={false} />
          ) : null}
          <ActionBar record={record} />
          <AnswerLines record={record} />
        </View>
      </View>
    </Row>
  );
}

/** What sums a group: a measurement group's range, chart and map; a location group's map. */
function GroupSummary({ records }: { records: AtRecord[] }) {
  const t = useTheme();
  const store = useStore();
  const collection = records[0].value.$type;
  if (collection === MEASUREMENT) {
    const group = metricGroups(records)[0];
    if (!group) return null;
    const series = {
      metric: group.metric,
      unit: group.unit,
      points: group.records,
    };
    const values = valueByLocation(group);
    const places = [...values.keys()]
      .map((u) => store.get(u))
      .filter(Boolean) as AtRecord[];
    const shapes = locationShapes(places).map((s) => ({
      ...s,
      value: formatNumber(String(values.get(s.id.split("#")[0])?.value ?? "")),
    }));
    const repo = parseAtUri(records[0].uri).repo;
    return (
      <View style={[a.gap_sm]}>
        <Link
          to={`/measurements?metric=${encodeURIComponent(group.metric)}&unit=${encodeURIComponent(group.unit)}&of=${encodeURIComponent(repo)}`}
          label={`${group.metric}: every value`}
          style={[a.gap_2xs]}
        >
          {({ hovered }) => (
            <>
              <Text
                style={[
                  a.text_lg,
                  a.font_semi_bold,
                  a.leading_snug,
                  hovered && a.underline,
                ]}
              >
                {group.metric}
              </Text>
              <Text
                style={[
                  a.text_md,
                  t.atoms.text_contrast_high,
                  { fontVariant: ["tabular-nums"] },
                ]}
              >
                {seriesSummary(series)}
              </Text>
            </>
          )}
        </Link>
        {records.length > 2 ? (
          <SeriesChart series={series} height={64} bare />
        ) : null}
        {shapes.length > 1 ? (
          <MapPreview
            shapes={shapes}
            height={180}
            to={`/locations?metric=${encodeURIComponent(group.metric)}&unit=${encodeURIComponent(group.unit)}&of=${encodeURIComponent(repo)}`}
          />
        ) : null}
      </View>
    );
  }
  if (collection === LOCATION) {
    const shapes = locationShapes(records);
    const repo = parseAtUri(records[0].uri).repo;
    return shapes.length ? (
      <MapPreview
        shapes={shapes}
        height={200}
        to={`/locations?of=${encodeURIComponent(repo)}`}
      />
    ) : null;
  }
  return null;
}

/** One line per record of a group, each a link, with what it is about when that differs. */
export function GroupRows({
  records,
  about,
}: {
  records: AtRecord[];
  about?: AtRecord;
}) {
  const t = useTheme();
  const store = useStore();
  const [open, setOpen] = useState(false);
  const shown = open ? records : records.slice(0, 3);
  return (
    <View
      style={[
        a.rounded_md,
        a.border,
        t.atoms.border_contrast_low,
        a.overflow_hidden,
      ]}
    >
      {shown.map((r, i) => {
        const of = about ? undefined : aboutOf(r, store);
        const ask = askOf(r, store);
        const answer = ask ? answerOf(ask, store) : undefined;
        return (
          <Link
            key={r.uri}
            to={recordHref(r.uri)}
            label={`${typeName(parseAtUri(r.uri).collection)}: ${headline(r)}`}
            style={[
              a.px_md,
              a.py_sm,
              a.gap_2xs,
              i > 0 && [a.border_t, t.atoms.border_contrast_low],
            ]}
            hoverStyle={t.atoms.bg_contrast_25}
          >
            <Text
              style={[a.text_sm, a.font_medium, a.leading_snug]}
              numberOfLines={2}
            >
              {headline(r)}
            </Text>
            {of || answer ? (
              <View style={[a.flex_row, a.align_center, a.gap_xs, a.flex_wrap]}>
                {answer ? (
                  answerIsYes(answer) ? (
                    <CircleCheck
                      size="xs"
                      style={t.atoms.text_contrast_medium}
                    />
                  ) : (
                    <CircleX size="xs" style={t.atoms.text_contrast_medium} />
                  )
                ) : null}
                <Text
                  style={[
                    a.text_xs,
                    t.atoms.text_contrast_medium,
                    a.flex_shrink,
                  ]}
                  numberOfLines={1}
                >
                  {[
                    answer ? `${answerWord(answer)} by you` : "",
                    of ? `about ${headline(of)}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
            ) : null}
          </Link>
        );
      })}
      {records.length > 3 ? (
        <Button
          label={open ? "Show fewer" : `Show all ${records.length}`}
          variant="ghost"
          color="secondary"
          size="small"
          shape="rectangular"
          style={[a.border_t, t.atoms.border_contrast_low, { borderRadius: 0 }]}
          onPress={() => setOpen((v) => !v)}
        >
          <ButtonText>
            {open ? "Show fewer" : `Show all ${records.length}`}
          </ButtonText>
          <ButtonIcon icon={ChevronDown} />
        </Button>
      ) : null}
    </View>
  );
}

/** "Acknowledge all": one press answers every record of a group that waits for an answer. */
export function AnswerAll({ records }: { records: AtRecord[] }) {
  const store = useStore();
  const toast = useToast();
  const open = records.filter((r) => {
    const ask = askOf(r, store);
    return ask && awaits(r, store) && !answerOf(ask, store);
  });
  if (open.length < 2) return null;
  const badge = askOf(open[0], store)?.kind === "badge";
  const word = badge ? "Accept" : "Acknowledge";
  return (
    <View style={[a.flex_row]}>
      <Button
        label={`${word} all ${open.length}`}
        size="small"
        color="primary"
        onPress={() => {
          const cp = store.checkpoint();
          const now = new Date().toISOString();
          const written: string[] = [];
          for (const r of open) {
            const ask = askOf(r, store)!;
            const rec =
              ask.kind === "badge"
                ? store.createRecord("app.certified.badge.response", {
                    badgeAward: ask.award,
                    response: "accepted",
                    createdAt: now,
                  })
                : store.createRecord(ACK, {
                    subject: ask.subject,
                    ...(ask.context
                      ? {
                          context: {
                            $type: "com.atproto.repo.strongRef",
                            ...ask.context,
                          },
                        }
                      : {}),
                    acknowledged: true,
                    createdAt: now,
                  });
            written.push(rec.uri);
          }
          toast.show(`${open.length} ${badge ? "accepted" : "acknowledged"}`, {
            label: "Undo",
            onPress: () => store.revert(cp, written),
          });
        }}
      >
        <ButtonIcon icon={CircleCheck} />
        <ButtonText>{`${word} all ${open.length}`}</ButtonText>
      </Button>
    </View>
  );
}

export function FeedGroupCard({
  records,
  first,
}: {
  records: AtRecord[];
  first?: boolean;
}) {
  const store = useStore();
  const lead = records[0];
  const { repo, collection } = parseAtUri(lead.uri);
  const abouts = records.map((r) => aboutOf(r, store)?.uri);
  const common =
    abouts[0] && abouts.every((u) => u === abouts[0])
      ? store.get(abouts[0]!)
      : undefined;
  return (
    <Row first={first}>
      <View style={[a.flex_row, a.gap_md]}>
        <AuthorAvatar repo={repo} />
        <View style={[a.flex_1, a.gap_sm, { minWidth: 0 }]}>
          <View style={[a.gap_xs]}>
            <Meta repo={repo} at={lead.value.createdAt} />
            <TypeLine collection={collection} count={records.length} />
          </View>
          <GroupSummary records={records} />
          {collection === MEASUREMENT ? null : (
            <GroupRows records={records} about={common} />
          )}
          {common ? <QuotedRecord record={common} /> : null}
          <AnswerAll records={records} />
        </View>
      </View>
    </Row>
  );
}

export function FeedItemView({
  item,
  first,
}: {
  item: FeedItem;
  first?: boolean;
}) {
  if (item.kind === "group")
    return <FeedGroupCard records={item.records} first={first} />;
  if (item.kind === "repost")
    return (
      <FeedRecordCard
        record={item.record}
        repostedBy={item.repost}
        first={first}
      />
    );
  return <FeedRecordCard record={item.record} first={first} />;
}
