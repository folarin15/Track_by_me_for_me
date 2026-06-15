import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  DeviceEventEmitter,
  NativeModules,
  PermissionsAndroid,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  StatusBar,
  Text,
  TextInput,
  View
} from "react-native";

type Tab = "today" | "plan" | "steps" | "phone";
type IconName =
  | "track"
  | "sun"
  | "plan"
  | "steps"
  | "phone"
  | "calendar"
  | "prayer"
  | "book"
  | "note";

const STORAGE = "track-rn:v1";
const colors = {
  bg: "#F7F9FF",
  ink: "#161C22",
  muted: "#444840",
  sage: "#506447",
  sageSoft: "#8DA382",
  sagePale: "#D2EAC5",
  oat: "#ECE2C9",
  clay: "#D48A78",
  blue: "#DDE3EB",
  line: "#D5DAE2",
  card: "#FFFFFF",
  faint: "#EFF4FC"
};

const tasks = [
  ["school", "School books at the right time"],
  ["exercise", "A small body reset"],
  ["startup", "One concrete startup task"],
  ["drawing", "Drawing practice"],
  ["fiction", "Fiction reading"]
] as const;

const prayers = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
const { StepCounter, TrackStorage } = NativeModules;

const timeline = [
  ["Morning", "Prayer, water, movement, school books"],
  ["Midday", "Prayer, classes, admin, reset"],
  ["Afternoon", "Startup work block"],
  ["Evening", "Prayer, drawing practice"],
  ["Night", "Fiction, review, final prayer"]
] as const;

export default function App() {
  const [tab, setTab] = useState<Tab>("today");
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState<Record<string, string>>({
    intention: "One school topic, one startup task.",
    quran: "One page after Fajr.",
    books: "School: one chapter. Fiction: 15 minutes.",
    review: "Keep prayer anchors, reduce phone noise, protect school time."
  });
  const [steps, setSteps] = useState(0);
  const [stepGoal, setStepGoal] = useState("5000");
  const [stepStatus, setStepStatus] = useState("Tap Enable Step Counting.");
  const stepSubscription = useRef<{ remove: () => void } | null>(null);

  const completedAnchors = useMemo(
    () => tasks.filter(([id]) => done[id]).length,
    [done]
  );

  useEffect(() => {
    TrackStorage?.getItem(STORAGE).then((raw: string | null) => {
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        done?: Record<string, boolean>;
        notes?: Record<string, string>;
        stepGoal?: string;
      };
      setDone(saved.done ?? {});
      setNotes((current) => ({ ...current, ...(saved.notes ?? {}) }));
      setStepGoal(saved.stepGoal ?? "5000");
    });
  }, []);

  useEffect(() => {
    TrackStorage?.setItem(STORAGE, JSON.stringify({ done, notes, stepGoal })).catch(
      () => undefined
    );
  }, [done, notes, stepGoal]);

  useEffect(() => {
    return () => stepSubscription.current?.remove();
  }, []);

  async function enableSteps() {
    stepSubscription.current?.remove();
    stepSubscription.current = null;

    if (!StepCounter) {
      setStepStatus("Step counter bridge is unavailable in this build.");
      return;
    }

    if (Platform.OS === "android" && Platform.Version >= 29) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION,
        {
          title: "Step counting",
          message: "Track needs motion access to count your daily steps.",
          buttonPositive: "Allow",
          buttonNegative: "Not now"
        }
      );
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        setStepStatus("Motion permission denied. Steps are paused.");
        return;
      }
    }

    stepSubscription.current = DeviceEventEmitter.addListener("TrackStepUpdate", (event) => {
      if (typeof event.steps === "number") setSteps(event.steps);
      if (typeof event.status === "string") setStepStatus(event.status);
    });
    await StepCounter.start();
  }

  function toggle(id: string) {
    setDone((current) => ({ ...current, [id]: !current[id] }));
  }

  function updateNote(id: string, value: string) {
    setNotes((current) => ({ ...current, [id]: value }));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />
      <View style={styles.app}>
        <TopBar />
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {tab === "today" && (
            <TodayScreen
              completedAnchors={completedAnchors}
              done={done}
              notes={notes}
              toggle={toggle}
              updateNote={updateNote}
            />
          )}
          {tab === "plan" && <PlanScreen notes={notes} updateNote={updateNote} />}
          {tab === "steps" && (
            <StepsScreen
              enableSteps={enableSteps}
              stepGoal={stepGoal}
              setStepGoal={setStepGoal}
              stepStatus={stepStatus}
              steps={steps}
            />
          )}
          {tab === "phone" && <PhoneScreen done={done} toggle={toggle} />}
        </ScrollView>
        <BottomNav active={tab} setActive={setTab} />
      </View>
    </SafeAreaView>
  );
}

function TopBar() {
  return (
    <View style={styles.topBar}>
      <Pressable style={styles.topIcon}>
        <Icon name="track" size={30} />
      </Pressable>
      <View style={styles.wordmarkWrap}>
        <Icon name="track" size={30} />
        <Text style={styles.wordmark}>track</Text>
      </View>
      <Pressable style={styles.topIcon}>
        <Icon name="calendar" size={28} />
      </Pressable>
    </View>
  );
}

function TodayScreen({
  completedAnchors,
  done,
  notes,
  toggle,
  updateNote
}: {
  completedAnchors: number;
  done: Record<string, boolean>;
  notes: Record<string, string>;
  toggle: (id: string) => void;
  updateNote: (id: string, value: string) => void;
}) {
  return (
    <View>
      <ScreenTitle title="Today" quote="Anchor the day before the day carries you." />
      <View style={styles.heroMark}>
        <Icon name="track" size={74} />
      </View>
      <Card>
        <CardTitle icon="track" title="Morning Intention" />
        <Divider />
        <TextInput
          multiline
          onChangeText={(value) => updateNote("intention", value)}
          style={styles.textArea}
          value={notes.intention}
        />
        <Text style={styles.progressText}>{completedAnchors} of 5 anchors complete</Text>
      </Card>

      <SectionTitle>Prayer Anchors</SectionTitle>
      <View style={styles.prayerGrid}>
        {prayers.map((name) => {
          const id = `prayer:${name}`;
          return (
            <Pressable
              key={name}
              onPress={() => toggle(id)}
              style={[styles.prayerPill, done[id] && styles.prayerDone]}
            >
              <Text style={[styles.prayerText, done[id] && styles.prayerDoneText]}>
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle>Main Anchors</SectionTitle>
      <Card>
        {tasks.map(([id, label]) => (
          <ChecklistRow
            key={id}
            checked={Boolean(done[id])}
            label={label}
            onPress={() => toggle(id)}
          />
        ))}
      </Card>

      <SectionTitle>Reading and Review</SectionTitle>
      <QuranCard done={done} notes={notes} toggle={toggle} updateNote={updateNote} />
      <BookTrackerCard done={done} notes={notes} toggle={toggle} updateNote={updateNote} />
    </View>
  );
}

function PlanScreen({
  notes,
  updateNote
}: {
  notes: Record<string, string>;
  updateNote: (id: string, value: string) => void;
}) {
  return (
    <View>
      <ScreenTitle title="Plan" quote="A rhythm is kinder than a rush." />
      <View style={styles.timeline}>
        {timeline.map(([time, title]) => (
          <View key={time} style={styles.timeBlock}>
            <Text style={styles.time}>{time}</Text>
            <Text style={styles.timeTitle}>{title}</Text>
          </View>
        ))}
      </View>
      <SectionTitle>Weekly Review</SectionTitle>
      <WeeklyReview notes={notes} updateNote={updateNote} />
    </View>
  );
}

function StepsScreen({
  enableSteps,
  stepGoal,
  setStepGoal,
  stepStatus,
  steps
}: {
  enableSteps: () => void;
  stepGoal: string;
  setStepGoal: (value: string) => void;
  stepStatus: string;
  steps: number;
}) {
  const goal = Math.max(Number(stepGoal) || 5000, 1);
  return (
    <View>
      <ScreenTitle title="Steps" />
      <View style={styles.stepsHero}>
        <View style={styles.ring}>
          <Text style={styles.stepsNumber}>{format(steps)}</Text>
          <Text style={styles.stepsGoal}>/ {format(goal)} steps</Text>
        </View>
      </View>
      <Text style={[styles.quote, styles.stepsQuote]}>"Movement is medicine."</Text>
      <Card>
        <Text style={styles.cardHeadline}>This Week</Text>
        <View style={styles.weekBars}>
          {[55, 82, 35, 58, 0, 0, 0].map((height, index) => (
            <View key={index} style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  { height: `${height}%` },
                  index === 3 && styles.barActive
                ]}
              />
            </View>
          ))}
        </View>
        <View style={styles.days}>
          {["M", "T", "W", "T", "F", "S", "S"].map((day, index) => (
            <Text key={`${day}-${index}`} style={[styles.day, index === 3 && styles.dayActive]}>
              {day}
            </Text>
          ))}
        </View>
      </Card>
      <Card>
        <Text style={styles.cardHeadline}>Step Goal</Text>
        <Pressable style={styles.primaryButton} onPress={enableSteps}>
          <Text style={styles.primaryButtonText}>Enable Step Counting</Text>
        </Pressable>
        <TextInput
          keyboardType="number-pad"
          onChangeText={setStepGoal}
          style={styles.numberInput}
          value={stepGoal}
        />
        <Text style={styles.small}>{stepStatus}</Text>
      </Card>
    </View>
  );
}

function PhoneScreen({
  done,
  toggle
}: {
  done: Record<string, boolean>;
  toggle: (id: string) => void;
}) {
  const phoneTasks = [
    ["delete-apps", "Delete distracting apps"],
    ["notifications", "Turn off noisy notifications"],
    ["home-screen", "Remove social apps from home screen"],
    ["limits", "Set app limits"]
  ] as const;
  return (
    <View>
      <ScreenTitle title="Phone" quote="Your phone is a tool, not a master." />
      <Card>
        <CardTitle icon="track" title="Digital Intent" />
        <Divider />
        {phoneTasks.map(([id, label]) => (
          <ChecklistRow
            key={id}
            checked={Boolean(done[id])}
            label={label}
            onPress={() => toggle(id)}
          />
        ))}
      </Card>
      <SectionTitle>Essential Tools</SectionTitle>
      <View style={styles.tiles}>
        <ToolTile color={colors.oat} icon="prayer" label="Prayer" />
        <ToolTile color={colors.sageSoft} icon="calendar" label="Calendar" />
        <ToolTile color={colors.clay} icon="note" label="Notes" />
        <ToolTile color={colors.blue} icon="book" label="Books" />
      </View>
    </View>
  );
}

function QuranCard({
  done,
  notes,
  toggle,
  updateNote
}: {
  done: Record<string, boolean>;
  notes: Record<string, string>;
  toggle: (id: string) => void;
  updateNote: (id: string, value: string) => void;
}) {
  return (
    <Card>
      <View style={styles.featureHeader}>
        <View>
          <Text style={styles.featureTitle}>Al-Mulk</Text>
          <Text style={styles.featureSubtitle}>"The Sovereignty"</Text>
        </View>
        <Pressable style={styles.smallButton}>
          <Text style={styles.smallButtonText}>Read</Text>
        </Pressable>
      </View>
      <Text style={styles.upperLabel}>Reading Rituals</Text>
      <ChecklistRow
        checked={Boolean(done["quran-translation"])}
        label="Read with translation"
        onPress={() => toggle("quran-translation")}
      />
      <ChecklistRow
        checked={Boolean(done["quran-reflect"])}
        label="Reflect on one verse"
        onPress={() => toggle("quran-reflect")}
      />
      <ChecklistRow
        checked={Boolean(done["quran-repeat"])}
        label="Repeat one ayah slowly"
        onPress={() => toggle("quran-repeat")}
      />
      <Text style={styles.reflectionTitle}>A moment for thought...</Text>
      <TextInput
        multiline
        onChangeText={(value) => updateNote("quran", value)}
        style={[styles.textArea, styles.oatTextArea]}
        value={notes.quran}
      />
    </Card>
  );
}

function BookTrackerCard({
  done,
  notes,
  toggle,
  updateNote
}: {
  done: Record<string, boolean>;
  notes: Record<string, string>;
  toggle: (id: string) => void;
  updateNote: (id: string, value: string) => void;
}) {
  return (
    <Card>
      <Text style={styles.upperLabel}>Reading Now</Text>
      <View style={styles.readingNow}>
        <View style={styles.bookCover}>
          <Icon name="book" size={46} />
        </View>
        <View style={styles.readingText}>
          <Text style={styles.bookTitle}>School + Fiction</Text>
          <Text style={styles.bookMeta}>30 mins today</Text>
          <View style={styles.progressRail}>
            <View style={styles.progressFill} />
          </View>
        </View>
      </View>
      <ChecklistRow
        checked={Boolean(done["daily-reading"])}
        label="Daily Reading Goal"
        onPress={() => toggle("daily-reading")}
      />
      <TextInput
        multiline
        onChangeText={(value) => updateNote("books", value)}
        style={styles.textArea}
        value={notes.books}
      />
      <Text style={styles.upperLabel}>Queue</Text>
      <View style={styles.queueRow}>
        <BookChip title="The Art of Simplicity" tone={colors.oat} />
        <BookChip title="A Quiet Page" tone={colors.blue} />
      </View>
    </Card>
  );
}

function BookChip({ title, tone }: { title: string; tone: string }) {
  return (
    <View style={styles.bookChip}>
      <View style={[styles.smallCover, { backgroundColor: tone }]}>
        <Icon name="book" size={30} />
      </View>
      <Text style={styles.bookChipText}>{title}</Text>
    </View>
  );
}

function WeeklyReview({
  notes,
  updateNote
}: {
  notes: Record<string, string>;
  updateNote: (id: string, value: string) => void;
}) {
  return (
    <Card>
      <Text style={styles.featureTitle}>Weekly Rhythm</Text>
      <Text style={styles.featureSubtitle}>A week of steady grounding</Text>
      <Text style={styles.upperLabel}>Weekly Insights</Text>
      <View style={styles.insightGrid}>
        <Insight label="Prayer" value="steady" />
        <Insight label="Study" value="protect mornings" />
        <Insight label="Phone" value="reduce noise" />
      </View>
      <Text style={styles.reflectionTitle}>Intentions for next week</Text>
      <TextInput
        multiline
        onChangeText={(value) => updateNote("review", value)}
        style={[styles.textArea, styles.oatTextArea]}
        value={notes.review}
      />
      <Pressable style={styles.primaryButton}>
        <Text style={styles.primaryButtonText}>Save Review</Text>
      </Pressable>
    </Card>
  );
}

function Insight({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.insight}>
      <Text style={styles.insightLabel}>{label}</Text>
      <Text style={styles.insightValue}>{value}</Text>
    </View>
  );
}

function ScreenTitle({ quote, title }: { quote?: string; title: string }) {
  return (
    <View style={styles.screenHeader}>
      <Text style={styles.h1}>{title}</Text>
      {quote ? <Text style={styles.quote}>"{quote}"</Text> : null}
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.h2}>{children}</Text>;
}

function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

function CardTitle({ icon, title }: { icon: IconName; title: string }) {
  return (
    <View style={styles.cardTitle}>
      <Icon name={icon} size={28} />
      <Text style={styles.cardTitleText}>{title}</Text>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

function ChecklistRow({
  checked,
  label,
  onPress
}: {
  checked: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.checkRow}>
      <View style={[styles.checkbox, checked && styles.checkboxChecked]} />
      <Text style={styles.checkText}>{label}</Text>
    </Pressable>
  );
}

function MiniNote({
  onChange,
  title,
  value
}: {
  onChange: (value: string) => void;
  title: string;
  value: string;
}) {
  return (
    <Card>
      <Text style={styles.cardHeadline}>{title}</Text>
      <TextInput multiline onChangeText={onChange} style={styles.textArea} value={value} />
    </Card>
  );
}

function ToolTile({
  color,
  icon,
  label
}: {
  color: string;
  icon: IconName;
  label: string;
}) {
  return (
    <Pressable style={[styles.tile, { backgroundColor: color }]}>
      <Icon name={icon} size={42} />
      <Text style={styles.tileText}>{label}</Text>
    </Pressable>
  );
}

function BottomNav({
  active,
  setActive
}: {
  active: Tab;
  setActive: (tab: Tab) => void;
}) {
  const items: Array<[Tab, IconName, string]> = [
    ["today", "sun", "Today"],
    ["plan", "plan", "Plan"],
    ["steps", "steps", "Steps"],
    ["phone", "phone", "Phone"]
  ];
  return (
    <View style={styles.bottomNav}>
      {items.map(([id, icon, label]) => (
        <Pressable
          key={id}
          onPress={() => setActive(id)}
          style={[styles.navItem, active === id && styles.navActive]}
        >
          <Icon name={icon} size={25} />
          <Text style={styles.navText}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Icon({ name, size }: { name: IconName; size: number }) {
  if (name === "track") return <TrackMark size={size} />;
  if (name === "sun") return <SunIcon size={size} />;
  if (name === "plan") return <PlanIcon size={size} />;
  if (name === "steps") return <StepsIcon size={size} />;
  if (name === "phone") return <PhoneIcon size={size} />;
  if (name === "calendar") return <CalendarIcon size={size} />;
  if (name === "prayer") return <PrayerIcon size={size} />;
  if (name === "book") return <BookIcon size={size} />;
  return <NoteIcon size={size} />;
}

function TrackMark({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View
        style={[
          styles.markStem,
          {
            height: size * 0.54,
            left: size * 0.47,
            top: size * 0.17,
            width: Math.max(3, size * 0.08)
          }
        ]}
      />
      <View
        style={[
          styles.markLeaf,
          {
            height: size * 0.24,
            left: size * 0.23,
            top: size * 0.22,
            transform: [{ rotate: "-28deg" }],
            width: size * 0.34
          }
        ]}
      />
      <View
        style={[
          styles.markLeaf,
          styles.markLeafSoft,
          {
            height: size * 0.24,
            left: size * 0.5,
            top: size * 0.34,
            transform: [{ rotate: "32deg" }],
            width: size * 0.34
          }
        ]}
      />
      <View
        style={[
          styles.markBowl,
          {
            borderWidth: Math.max(2, size * 0.06),
            height: size * 0.3,
            left: size * 0.27,
            top: size * 0.58,
            width: size * 0.48
          }
        ]}
      />
    </View>
  );
}

function SunIcon({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View style={[styles.sunCore, scale(size, 0.36)]} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <View
          key={i}
          style={[
            styles.sunRay,
            {
              height: size * 0.18,
              left: size * 0.47,
              top: size * 0.02,
              transform: [
                { translateY: size * 0.32 },
                { rotate: `${i * 45}deg` },
                { translateY: -size * 0.32 }
              ],
              width: Math.max(2, size * 0.07)
            }
          ]}
        />
      ))}
    </View>
  );
}

function PlanIcon({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View style={[styles.planBack, scale(size, 0.56)]} />
      <View style={[styles.planFront, scale(size, 0.56)]} />
    </View>
  );
}

function StepsIcon({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View style={[styles.stepHead, scale(size, 0.16)]} />
      <View style={[styles.stepBody, { height: size * 0.42, width: Math.max(3, size * 0.1) }]} />
      <View style={[styles.stepLeg, { transform: [{ rotate: "28deg" }], width: size * 0.42 }]} />
      <View style={[styles.stepLegTwo, { transform: [{ rotate: "-28deg" }], width: size * 0.36 }]} />
    </View>
  );
}

function PhoneIcon({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View style={[styles.phoneShape, scale(size, 0.6)]}>
        <View style={styles.phoneSlashOne} />
        <View style={styles.phoneSlashTwo} />
      </View>
    </View>
  );
}

function CalendarIcon({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View style={[styles.calendarShape, scale(size, 0.72)]}>
        <View style={styles.calendarLine} />
        <View style={styles.calendarDotRow} />
      </View>
    </View>
  );
}

function PrayerIcon({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View style={[styles.prayerDrop, scale(size, 0.62)]} />
      <View style={[styles.prayerBase, { width: size * 0.45 }]} />
    </View>
  );
}

function BookIcon({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View style={[styles.bookPage, { height: size * 0.52, width: size * 0.36 }]} />
      <View style={[styles.bookPageRight, { height: size * 0.52, width: size * 0.36 }]} />
    </View>
  );
}

function NoteIcon({ size }: { size: number }) {
  return (
    <View style={[styles.iconBox, { height: size, width: size }]}>
      <View style={[styles.noteLine, { top: size * 0.22, width: size * 0.58 }]} />
      <View style={[styles.noteLine, { top: size * 0.38, width: size * 0.46 }]} />
      <View style={[styles.notePencil, { height: size * 0.34, width: Math.max(3, size * 0.1) }]} />
    </View>
  );
}

function scale(size: number, ratio: number) {
  const value = size * ratio;
  return { height: value, width: value };
}

function format(value: number) {
  return new Intl.NumberFormat().format(value);
}

const styles = StyleSheet.create({
  safe: {
    backgroundColor: colors.bg,
    flex: 1
  },
  app: {
    backgroundColor: colors.bg,
    flex: 1
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 64,
    paddingHorizontal: 24,
    paddingTop: 14
  },
  topIcon: {
    alignItems: "center",
    height: 48,
    justifyContent: "center",
    width: 48
  },
  wordmarkWrap: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10
  },
  wordmark: {
    color: colors.sage,
    fontFamily: "serif",
    fontSize: 34,
    letterSpacing: 5,
    lineHeight: 40
  },
  scroll: {
    paddingBottom: 126,
    paddingHorizontal: 24
  },
  screenHeader: {
    alignItems: "center"
  },
  h1: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 44,
    fontWeight: "700",
    letterSpacing: 0,
    lineHeight: 50,
    marginTop: 44,
    textAlign: "center"
  },
  h2: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: 0,
    lineHeight: 38,
    marginBottom: 18,
    marginTop: 38
  },
  quote: {
    color: colors.muted,
    fontSize: 23,
    fontStyle: "italic",
    lineHeight: 31,
    marginBottom: 54,
    marginTop: 10,
    maxWidth: 320,
    textAlign: "center"
  },
  stepsQuote: {
    alignSelf: "center",
    marginBottom: 50,
    marginTop: 50
  },
  heroMark: {
    alignItems: "center",
    marginBottom: 12,
    marginTop: -22
  },
  card: {
    backgroundColor: colors.card,
    borderColor: "rgba(213,218,226,0.55)",
    borderRadius: 22,
    borderWidth: 1,
    marginBottom: 26,
    padding: 26,
    shadowColor: colors.sage,
    shadowOpacity: 0.05,
    shadowRadius: 22
  },
  cardTitle: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    marginBottom: 20
  },
  cardTitleText: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: 0,
    lineHeight: 36
  },
  cardHeadline: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 30,
    fontWeight: "700",
    letterSpacing: 0,
    lineHeight: 36,
    marginBottom: 18
  },
  divider: {
    backgroundColor: colors.line,
    height: 1,
    marginBottom: 22
  },
  textArea: {
    backgroundColor: colors.faint,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 17,
    lineHeight: 25,
    minHeight: 112,
    padding: 16,
    textAlignVertical: "top"
  },
  progressText: {
    color: colors.sage,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 14
  },
  prayerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14
  },
  prayerPill: {
    alignItems: "center",
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 64,
    width: "47.8%"
  },
  prayerDone: {
    backgroundColor: colors.sageSoft,
    borderColor: colors.sage
  },
  prayerText: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "600"
  },
  prayerDoneText: {
    color: "#FFFFFF"
  },
  checkRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: 16,
    marginVertical: 9
  },
  checkbox: {
    borderColor: "#C4C8BD",
    borderRadius: 7,
    borderWidth: 3,
    height: 30,
    width: 30
  },
  checkboxChecked: {
    backgroundColor: colors.sage,
    borderColor: colors.sage
  },
  checkText: {
    color: colors.ink,
    flex: 1,
    fontSize: 20,
    lineHeight: 27
  },
  timeline: {
    gap: 16
  },
  timeBlock: {
    backgroundColor: colors.card,
    borderColor: "rgba(213,218,226,0.65)",
    borderRadius: 22,
    borderWidth: 1,
    padding: 20
  },
  time: {
    color: colors.sage,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.5,
    textTransform: "uppercase"
  },
  timeTitle: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 25,
    fontWeight: "700",
    lineHeight: 31,
    marginTop: 7
  },
  stepsHero: {
    alignItems: "center",
    marginTop: 76
  },
  ring: {
    alignItems: "center",
    borderColor: colors.sage,
    borderRadius: 160,
    borderWidth: 18,
    height: 280,
    justifyContent: "center",
    width: 280
  },
  stepsNumber: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 50,
    fontWeight: "700",
    lineHeight: 58
  },
  stepsGoal: {
    color: colors.muted,
    fontSize: 22,
    marginTop: 8
  },
  weekBars: {
    alignItems: "flex-end",
    flexDirection: "row",
    gap: 14,
    height: 160,
    marginTop: 8
  },
  barTrack: {
    backgroundColor: "#EEF1F6",
    borderRadius: 999,
    flex: 1,
    height: "100%",
    justifyContent: "flex-end",
    overflow: "hidden"
  },
  barFill: {
    backgroundColor: "#AAB5AA",
    borderRadius: 999,
    width: "100%"
  },
  barActive: {
    backgroundColor: colors.sage
  },
  days: {
    flexDirection: "row",
    gap: 14,
    marginTop: 12
  },
  day: {
    color: "#9A9E98",
    flex: 1,
    fontSize: 20,
    textAlign: "center"
  },
  dayActive: {
    color: colors.ink,
    fontWeight: "800"
  },
  primaryButton: {
    alignItems: "center",
    backgroundColor: colors.sage,
    borderRadius: 999,
    justifyContent: "center",
    marginBottom: 14,
    minHeight: 52
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700"
  },
  numberInput: {
    backgroundColor: colors.faint,
    borderColor: colors.line,
    borderRadius: 16,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 24,
    fontWeight: "800",
    marginBottom: 12,
    padding: 16
  },
  small: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 23
  },
  featureHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 22
  },
  featureTitle: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: 0,
    lineHeight: 40
  },
  featureSubtitle: {
    color: "#6B6450",
    fontSize: 16,
    fontStyle: "italic",
    lineHeight: 24,
    marginTop: 3
  },
  smallButton: {
    alignItems: "center",
    backgroundColor: colors.sage,
    borderRadius: 999,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 18
  },
  smallButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800"
  },
  upperLabel: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 12,
    marginTop: 10,
    textTransform: "uppercase"
  },
  reflectionTitle: {
    color: "#6B6450",
    fontFamily: "serif",
    fontSize: 24,
    fontStyle: "italic",
    fontWeight: "700",
    lineHeight: 30,
    marginBottom: 12,
    marginTop: 18
  },
  oatTextArea: {
    backgroundColor: "rgba(236,226,201,0.35)"
  },
  readingNow: {
    backgroundColor: "#F2E8CF",
    borderRadius: 24,
    flexDirection: "row",
    gap: 16,
    marginBottom: 18,
    padding: 18
  },
  bookCover: {
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 18,
    height: 112,
    justifyContent: "center",
    width: 78
  },
  readingText: {
    flex: 1,
    justifyContent: "center"
  },
  bookTitle: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 25,
    fontWeight: "700",
    lineHeight: 31
  },
  bookMeta: {
    color: colors.muted,
    fontSize: 15,
    fontStyle: "italic",
    marginTop: 4
  },
  progressRail: {
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: 999,
    height: 9,
    marginTop: 16,
    overflow: "hidden"
  },
  progressFill: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    height: "100%",
    width: "68%"
  },
  queueRow: {
    flexDirection: "row",
    gap: 16
  },
  bookChip: {
    flex: 1,
    gap: 9
  },
  smallCover: {
    alignItems: "center",
    aspectRatio: 0.68,
    borderRadius: 18,
    justifyContent: "center"
  },
  bookChipText: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 19
  },
  insightGrid: {
    gap: 12,
    marginBottom: 8
  },
  insight: {
    backgroundColor: colors.faint,
    borderRadius: 16,
    padding: 16
  },
  insightLabel: {
    color: colors.sage,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 4,
    textTransform: "uppercase"
  },
  insightValue: {
    color: colors.ink,
    fontFamily: "serif",
    fontSize: 23,
    fontWeight: "700",
    lineHeight: 29
  },
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 22
  },
  tile: {
    alignItems: "center",
    borderRadius: 18,
    gap: 18,
    justifyContent: "center",
    minHeight: 172,
    width: "46.6%"
  },
  tileText: {
    color: "#273026",
    fontSize: 18,
    letterSpacing: 0.5
  },
  bottomNav: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.96)",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-around",
    left: 0,
    paddingBottom: 12,
    paddingHorizontal: 14,
    paddingTop: 12,
    position: "absolute",
    right: 0,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 24
  },
  navItem: {
    alignItems: "center",
    borderRadius: 999,
    gap: 4,
    justifyContent: "center",
    minHeight: 62,
    width: "24%"
  },
  navActive: {
    backgroundColor: colors.sageSoft
  },
  navText: {
    color: "#22291F",
    fontSize: 15
  },
  iconBox: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative"
  },
  markStem: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    position: "absolute",
    transform: [{ rotate: "42deg" }]
  },
  markLeaf: {
    backgroundColor: colors.sage,
    borderBottomLeftRadius: 999,
    borderTopRightRadius: 999,
    position: "absolute"
  },
  markLeafSoft: {
    backgroundColor: colors.sageSoft
  },
  markBowl: {
    borderColor: colors.sage,
    borderTopColor: "transparent",
    borderLeftColor: "transparent",
    borderRadius: 999,
    position: "absolute",
    transform: [{ rotate: "45deg" }]
  },
  sunCore: {
    borderColor: colors.sage,
    borderRadius: 999,
    borderWidth: 2,
    position: "absolute"
  },
  sunRay: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    position: "absolute"
  },
  planBack: {
    borderColor: colors.sage,
    borderRadius: 3,
    borderWidth: 2,
    left: "14%",
    position: "absolute",
    top: "14%"
  },
  planFront: {
    borderColor: colors.sage,
    borderRadius: 3,
    borderWidth: 2,
    position: "absolute"
  },
  stepHead: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    position: "absolute",
    top: "5%"
  },
  stepBody: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    position: "absolute",
    top: "24%"
  },
  stepLeg: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    height: 3,
    left: "28%",
    position: "absolute",
    top: "64%"
  },
  stepLegTwo: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    height: 3,
    left: "38%",
    position: "absolute",
    top: "72%"
  },
  phoneShape: {
    borderColor: colors.sage,
    borderRadius: 5,
    borderWidth: 2,
    position: "absolute"
  },
  phoneSlashOne: {
    backgroundColor: colors.sage,
    height: 2,
    left: "24%",
    position: "absolute",
    top: "35%",
    transform: [{ rotate: "45deg" }],
    width: "54%"
  },
  phoneSlashTwo: {
    backgroundColor: colors.sage,
    height: 2,
    left: "24%",
    position: "absolute",
    top: "35%",
    transform: [{ rotate: "-45deg" }],
    width: "54%"
  },
  calendarShape: {
    borderColor: colors.sage,
    borderRadius: 5,
    borderWidth: 2,
    position: "absolute"
  },
  calendarLine: {
    backgroundColor: colors.sage,
    height: 2,
    left: 0,
    position: "absolute",
    right: 0,
    top: "32%"
  },
  calendarDotRow: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    height: 4,
    left: "22%",
    position: "absolute",
    top: "58%",
    width: "56%"
  },
  prayerDrop: {
    borderColor: colors.sage,
    borderRadius: 999,
    borderWidth: 2,
    position: "absolute",
    transform: [{ rotate: "45deg" }]
  },
  prayerBase: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    height: 3,
    position: "absolute",
    top: "70%"
  },
  bookPage: {
    borderColor: colors.sage,
    borderRadius: 3,
    borderWidth: 2,
    left: "16%",
    position: "absolute",
    top: "25%"
  },
  bookPageRight: {
    borderColor: colors.sage,
    borderRadius: 3,
    borderWidth: 2,
    position: "absolute",
    right: "16%",
    top: "25%"
  },
  noteLine: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    height: 3,
    left: "14%",
    position: "absolute"
  },
  notePencil: {
    backgroundColor: colors.sage,
    borderRadius: 999,
    position: "absolute",
    right: "20%",
    top: "52%",
    transform: [{ rotate: "45deg" }]
  }
});
