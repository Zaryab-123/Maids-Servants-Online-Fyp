import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/web/Icon';
import { useFocusEffect } from '@/web/navigation';
import { courseApi, courseColors as C } from '../helpers/courseApi';
import NotificationHelper from '../Notification/NotificationHelper';
import { SERVER_BASE } from '../../config';
import { ListView, Spinner, StyleSheet, changeText, press, sx } from '@/web';

const SYLLABUS_PREVIEW_ITEMS = 3;

function resolveCompanyPicture(path) {
  if (!path || typeof path !== 'string') return null;
  const clean = path.trim().replace(/\\/g, '/');
  if (!clean) return null;
  if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  const relative = clean.startsWith('/')
    ? clean
    : clean.startsWith('Images/')
      ? `/${clean}`
      : `/Images/${clean}`;
  return `${SERVER_BASE}${relative}`;
}

function getSyllabusItems(syllabus) {
  if (typeof syllabus !== 'string' || !syllabus.trim()) return [];
  return syllabus
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^(?:[•*▪◦-]\s*|\d+[.)]\s*)/, '').trim())
    .filter(Boolean);
}

export default function WorkerCourseCatalogueScreen({ navigation }) {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enrollingId, setEnrollingId] = useState(null);
  const requestSeq = useRef(0);
  // Search ~400 ms after the user stops typing instead of on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 400);
    return () => clearTimeout(t);
  }, [q]);
  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    try {
      setLoading(true);
      const result = await courseApi(`/api/worker/courses?search=${encodeURIComponent(query)}`);
      if (seq === requestSeq.current) setRows(Array.isArray(result) ? result : []);
    } catch (e) {
      if (seq === requestSeq.current) NotificationHelper.showError(e.message);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [query]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  const enroll = async (id) => {
    if (enrollingId) return;
    setEnrollingId(id);
    try {
      const x = await courseApi(`/api/worker/courses/${id}/enroll`, { method: 'POST' });
      NotificationHelper.showSuccess(x.message);
      load();
    } catch (e) {
      NotificationHelper.showError(e.message);
    } finally {
      setEnrollingId(null);
    }
  };
  const Card = ({ item }) => {
    const [showAllSyllabus, setShowAllSyllabus] = useState(false);
    const syllabusItems = getSyllabusItems(item.syllabus);
    const visibleSyllabus = showAllSyllabus
      ? syllabusItems
      : syllabusItems.slice(0, SYLLABUS_PREVIEW_ITEMS);
    const companyPicture = resolveCompanyPicture(item.companyPicture);
    const alreadyEnrolled = !!item.enrollmentStatus;

    return (
      <div className="v" style={sx(s.card)}>
        <div className="v" style={sx(s.top)}>
          <div className="v" style={sx(s.companyLogo)}>
            <Icon name="office-building" size={23} color={C.primary} />
            {companyPicture ? (
              <img className="img" alt="" src={companyPicture} style={sx(s.companyLogoImage)} />
            ) : null}
          </div>
          <div className="v" style={sx(s.titleColumn)}>
            <span className="t" style={sx(s.title)}>
              {item.courseName}
            </span>
            <span className="t" style={sx(s.company)}>
              {item.companyName || 'Training provider'}
            </span>
          </div>
          {item.enrollmentStatus ? (
            <span className="t" style={sx(s.badge)}>
              {item.enrollmentStatus}
            </span>
          ) : null}
        </div>

        <div className="v" style={sx(s.metaRow)}>
          <Icon name="calendar-range" size={16} color={C.primary} />
          <span className="t" style={sx(s.metaText)}>{item.startDate} — {item.endDate}</span>
        </div>
        <div className="v" style={sx(s.metaRow)}>
          <Icon name="clock-outline" size={16} color={C.primary} />
          <span className="t" style={sx(s.metaText)}>{item.classTimings}</span>
        </div>

        {item.description ? (
          <span className="t" style={sx(s.description)}>{item.description}</span>
        ) : null}

        <div className="v" style={sx(s.syllabusSection)}>
          <div className="v" style={sx(s.syllabusTitleRow)}>
            <Icon name="format-list-bulleted" size={17} color={C.primary} />
            <span className="t" style={sx(s.syllabusTitle)}>Syllabus</span>
          </div>
          {syllabusItems.length > 0 ? (
            <>
              {visibleSyllabus.map((line, index) => (
                <div className="v" style={sx(s.syllabusBulletRow)} key={`${index}-${line}`}>
                  <span className="t" style={sx(s.bullet)}>•</span>
                  <span className="t" style={sx(s.syllabusItem)}>{line}</span>
                </div>
              ))}
              {syllabusItems.length > SYLLABUS_PREVIEW_ITEMS ? (
                <button
                  className="v btn"
                  type="button"
                  style={sx(s.showMoreButton)}
                  onClick={() => setShowAllSyllabus((current) => !current)}
                >
                  <span className="t" style={sx(s.showMoreText)}>
                    {showAllSyllabus
                      ? 'Show less'
                      : `Show ${syllabusItems.length - SYLLABUS_PREVIEW_ITEMS} more`}
                  </span>
                  <Icon name={showAllSyllabus ? 'chevron-up' : 'chevron-down'} size={16} color={C.primary} />
                </button>
              ) : null}
            </>
          ) : (
            <span className="t" style={sx(s.noSyllabus)}>Syllabus not provided.</span>
          )}
        </div>

        <button
          className="v btn"
          type="button"
          disabled={alreadyEnrolled || enrollingId === item.courseId}
          style={sx([s.button, alreadyEnrolled && s.disabled])}
          onClick={press(() => enroll(item.courseId))}
        >
          <span className="t" style={sx(s.buttonText)}>
            {alreadyEnrolled ? 'Already enrolled' : 'Enroll now'}
          </span>
        </button>
      </div>
    );
  };
  return (
    <div className="v screen" style={sx(s.page)}>
      <div className="v" style={sx(s.header)}>
        <button className="v btn" type="button" onClick={press(() => navigation.goBack())}>
          <Icon name="arrow-left" size={24} color={C.white} />
        </button>
        <div className="v" style={sx({ flex: 1 })}>
          <span className="t" style={sx(s.heading)}>
            Training Courses
          </span>
          <span className="t" style={sx(s.sub)}>
            Learn from verified companies
          </span>
        </div>
        <button
          className="v btn"
          type="button"
          onClick={press(() => navigation.navigate('WorkerMyCoursesScreen'))}
        >
          <Icon name="book-check-outline" size={25} color={C.white} />
        </button>
      </div>
      <div className="v" style={sx(s.search)}>
        <Icon name="magnify" size={21} color={C.muted} />
        <input
          className="input"
          style={sx({ flex: 1, color: C.text })}
          placeholder="Search courses"
          value={q ?? ''}
          onChange={changeText(setQ)}
        />
      </div>
      {loading ? (
        <Spinner style={{ marginTop: 50 }} color={C.primary} />
      ) : (
        <ListView
          data={rows}
          keyExtractor={(x) => String(x.courseId)}
          renderItem={Card}
          contentContainerStyle={{ padding: 15 }}
          ListEmptyComponent={
            <span className="t" style={sx(s.empty)}>
              No active courses found.
            </span>
          }
        />
      )}
    </div>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.background },
  header: {
    backgroundColor: C.primary,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heading: { color: C.white, fontSize: 20, fontWeight: '800' },
  sub: { color: '#DCEBFF', fontSize: 12 },
  search: {
    margin: 15,
    marginBottom: 0,
    backgroundColor: C.white,
    borderRadius: 13,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.border,
  },
  card: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 17,
    padding: 16,
    marginBottom: 12,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  companyLogo: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: C.pale,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  companyLogoImage: { width: 46, height: 46, position: 'absolute', left: 0, top: 0, objectFit: 'cover' },
  titleColumn: { flex: 1 },
  title: { fontSize: 16, fontWeight: '800', color: C.text },
  company: { fontSize: 12, color: C.primary, marginTop: 3 },
  badge: {
    color: C.success,
    fontWeight: '700',
    fontSize: 10,
    backgroundColor: '#E7F7F0',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
    overflow: 'hidden',
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 11 },
  metaText: { color: C.muted, fontSize: 12, marginLeft: 7 },
  description: { color: C.text, lineHeight: 19, marginTop: 11 },
  syllabusSection: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E8EEF6',
    borderRadius: 12,
    padding: 12,
    marginTop: 13,
  },
  syllabusTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  syllabusTitle: { color: C.text, fontSize: 13, fontWeight: '800', marginLeft: 6 },
  syllabusBulletRow: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 5 },
  bullet: { color: C.primary, fontSize: 15, lineHeight: 19, marginRight: 8 },
  syllabusItem: { color: C.text, fontSize: 12, lineHeight: 19, flex: 1 },
  noSyllabus: { color: C.muted, fontSize: 12, paddingTop: 5 },
  showMoreButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginTop: 8 },
  showMoreText: { color: C.primary, fontSize: 12, fontWeight: '700', marginRight: 2 },
  button: {
    backgroundColor: C.primary,
    borderRadius: 11,
    padding: 12,
    alignItems: 'center',
    marginTop: 15,
  },
  disabled: { backgroundColor: '#94A3B8' },
  buttonText: { color: C.white, fontWeight: '800' },
  empty: { textAlign: 'center', color: C.muted, padding: 50 },
});
