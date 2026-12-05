/**
 * An activity claim, laid out as the lexicon describes a hypercert: the claim
 * itself (title, period, work scope, contributors, locations, rights), then
 * the records other accounts have written about it, grouped by type.
 *
 * Each property appears once. The summary under the title holds the values
 * that fit on a line; a section below holds a property only when it has more
 * to show (contributor roles and weights, location geometry).
 */
import { View } from "react-native";

import { atoms as a, useBreakpoints, useTheme } from "#/alf";
import {
  Calendar,
  Contribution,
  Location,
  Rights,
  WorkScope as WorkScopeIcon,
} from "#/components/icons";
import { Link } from "#/components/Link";
import { Text } from "#/components/Typography";
import { ContextCounts } from "#/hypercert/ActivityClaimItem";
import { BacklinkSections } from "#/hypercert/Backlinks";
import {
  AvatarStack,
  ContributorList,
  hasContributorDetail,
  resolveContributors,
} from "#/hypercert/Contributors";
import { Properties, hasProperties } from "#/hypercert/Properties";
import { Hero } from "#/hypercert/Hero";
import { LocationsMap } from "#/hypercert/LocationCard";
import { PeriodBar } from "#/hypercert/Period";
import { Pill } from "#/hypercert/Pills";
import { RecordChip } from "#/hypercert/RecordChip";
import { RecordPanel } from "#/hypercert/RecordPanel";
import { Section } from "#/hypercert/Section";
import { WorkScopeView } from "#/hypercert/WorkScope";
import { propertyName } from "#/lexicon";
import { type AtRecord, isStrongRef, recordHref } from "#/lib/at";
import { formatDate, formatDuration } from "#/lib/format";
import { useStore } from "#/state/store";

const SHOWN = [
  "title",
  "shortDescription",
  "shortDescriptionFacets",
  "description",
  "image",
  "contributors",
  "workScope",
  "startDate",
  "endDate",
  "locations",
  "rights",
];

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Calendar;
  label: string;
  children: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={[a.flex_row, a.gap_md, a.align_start]}>
      <View style={[a.pt_2xs]}>
        <Icon size="md" style={t.atoms.text_contrast_medium} />
      </View>
      <View style={[a.flex_1, a.gap_xs, { minWidth: 0 }]}>
        <Text style={[a.text_xs, a.font_medium, t.atoms.text_contrast_medium]}>
          {label}
        </Text>
        {children}
      </View>
    </View>
  );
}

/** One contributor: name, then role and weight on the line below. */
function SoleContributor({ contributors }: { contributors: any[] }) {
  const t = useTheme();
  const store = useStore();
  const [c] = resolveContributors(contributors, store);
  const detail = [
    c.role,
    c.weight
      ? `${propertyName("contributionWeight").toLowerCase()} ${c.weight}`
      : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
  const line = (hovered: boolean) => (
    <View style={[a.flex_row, a.align_center, a.gap_sm]}>
      <AvatarStack contributors={contributors} size={22} />
      <View style={[a.flex_shrink]}>
        <Text style={[a.text_md]} numberOfLines={1}>
          <Text style={[a.text_md, hovered && a.underline]}>{c.name}</Text>
          {c.secondary ? (
            <Text
              style={[a.text_sm, t.atoms.text_contrast_medium]}
            >{`  ${c.secondary}`}</Text>
          ) : null}
        </Text>
        {detail ? (
          <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
  return c.href ? (
    <Link to={c.href} label={c.name} style={[a.self_start]}>
      {({ hovered }) => line(hovered)}
    </Link>
  ) : (
    line(false)
  );
}

/** Description values: an inline string, or a reference to another record. */
function Description({ value }: { value: any }) {
  const t = useTheme();
  if (!value) return null;
  if (isStrongRef(value)) return <RecordChip value={value} />;
  if (typeof value.value === "string") {
    return (
      <View style={[a.gap_md]}>
        {value.value.split(/\n{2,}/).map((p: string, i: number) => (
          <Text
            key={i}
            selectable
            style={[a.text_md, a.leading_relaxed, t.atoms.text_contrast_high]}
          >
            {p}
          </Text>
        ))}
      </View>
    );
  }
  return (
    <Text style={[a.text_sm, t.atoms.text_contrast_medium]}>{value.$type}</Text>
  );
}

export function ActivityClaimView({ record }: { record: AtRecord }) {
  const t = useTheme();
  const store = useStore();
  const { gtPhone } = useBreakpoints();
  const v = record.value;
  const contributors = resolveContributors(v.contributors, store);
  const locations = (v.locations ?? []).filter(isStrongRef);
  const rights = isStrongRef(v.rights) ? store.get(v.rights.uri) : undefined;
  const duration = formatDuration(v.startDate, v.endDate);

  return (
    <View>
      <Hero
        record={record}
        title={v.title}
        text={v.shortDescription}
        image={v.image}
        after={
          <View
            style={[a.gap_lg, a.pt_md, a.border_t, t.atoms.border_contrast_low]}
          >
            {(v.startDate || v.endDate) && (
              <Fact
                icon={Calendar}
                label={`${propertyName("startDate")} – ${propertyName("endDate").toLowerCase()}`}
              >
                <Text style={[a.text_md, a.font_medium]}>
                  {v.startDate ? formatDate(v.startDate) : "—"} –{" "}
                  {v.endDate ? formatDate(v.endDate) : "—"}
                  {duration ? (
                    <Text
                      style={[a.text_md, t.atoms.text_contrast_medium]}
                    >{` · ${duration}`}</Text>
                  ) : null}
                </Text>
                <PeriodBar
                  startDate={v.startDate}
                  endDate={v.endDate}
                  showScale
                />
              </Fact>
            )}
            {v.workScope && (
              <Fact icon={WorkScopeIcon} label={propertyName("workScope")}>
                <WorkScopeView workScope={v.workScope} />
              </Fact>
            )}
            {contributors.length > 0 && (
              <Fact icon={Contribution} label={propertyName("contributors")}>
                {contributors.length === 1 ? (
                  <SoleContributor contributors={v.contributors} />
                ) : (
                  <View style={[a.flex_row, a.align_center, a.gap_sm]}>
                    <AvatarStack contributors={v.contributors} size={22} />
                    <Text style={[a.text_md, a.flex_1]} numberOfLines={2}>
                      {contributors.map((c) => c.name).join(", ")}
                    </Text>
                  </View>
                )}
              </Fact>
            )}
            {locations.length > 0 && (
              <Fact icon={Location} label={propertyName("locations")}>
                <Text style={[a.text_md]} numberOfLines={2}>
                  {locations
                    .map(
                      (l: { uri: string }) =>
                        store.get(l.uri)?.value.name ?? "Location",
                    )
                    .join(", ")}
                </Text>
              </Fact>
            )}
            {rights && (
              <Fact icon={Rights} label={propertyName("rights")}>
                <Link
                  to={recordHref(rights.uri)}
                  label={`${propertyName("rights")}: ${rights.value.rightsName}`}
                  style={[a.gap_xs, a.self_start]}
                >
                  {({ hovered }) => (
                    <>
                      <View
                        style={[
                          a.flex_row,
                          a.align_center,
                          a.gap_sm,
                          a.flex_wrap,
                        ]}
                      >
                        <Text style={[a.text_md, hovered && a.underline]}>
                          {rights.value.rightsName}
                        </Text>
                        <Pill label={rights.value.rightsType} mono />
                      </View>
                      {rights.value.rightsDescription ? (
                        <Text
                          style={[
                            a.text_sm,
                            a.leading_snug,
                            t.atoms.text_contrast_medium,
                          ]}
                        >
                          {rights.value.rightsDescription}
                        </Text>
                      ) : null}
                    </>
                  )}
                </Link>
              </Fact>
            )}
          </View>
        }
      >
        <ContextCounts uri={record.uri} />
      </Hero>

      {v.description && (
        <Section title={propertyName("description")}>
          <Description value={v.description} />
        </Section>
      )}

      {hasContributorDetail(contributors) && (
        <Section
          title={propertyName("contributors")}
          count={contributors.length}
          icon={Contribution}
        >
          <ContributorList contributors={v.contributors} />
        </Section>
      )}

      {locations.length > 0 && (
        <Section
          title={propertyName("locations")}
          count={locations.length}
          icon={Location}
        >
          <LocationsMap
            values={locations}
            to={`/locations?of=${encodeURIComponent(record.uri)}`}
          />
        </Section>
      )}

      <BacklinkSections target={record.uri} />

      {hasProperties(record, SHOWN) && (
        <Section title="Other properties">
          <Properties record={record} omit={SHOWN} />
        </Section>
      )}

      <RecordPanel record={record} />
    </View>
  );
}
