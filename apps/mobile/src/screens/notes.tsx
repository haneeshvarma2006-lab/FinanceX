import { useEffect, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useNavigation, usePreventRemove, type StaticScreenProps } from '@react-navigation/native';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import PenLine from 'lucide-react-native/icons/pen-line';
import Pin from 'lucide-react-native/icons/pin';
import { api, ORIGIN, useApi, type Note } from '../api';
import { Tile } from '../art';
import { isoDay, noteLines, shortDay } from '../format';
import { feel } from '../motion';
import type { Screens } from '../nav';
import {
  Button,
  Card,
  Choice,
  DeleteButton,
  Empty,
  Field,
  FormScreen,
  Loading,
  Notice,
  Row,
  Text,
  useSave,
} from '../ui';

export function NotesScreen() {
  const { navigate } = useNavigation();
  // shortcut: searches the 200 newest notes, which is all the server sends; ask it to search past that
  const { data, error } = useApi<Note[]>('notes');
  const [search, setSearch] = useState('');
  const wanted = search.trim().toLowerCase();
  const found = data?.filter(({ title, body }) =>
    `${title ?? ''}\n${body}`.toLowerCase().includes(wanted),
  );

  return (
    <FormScreen footer={<Button label="Write a note" onPress={() => navigate('Note', {})} />}>
      {error && <Notice>{error}</Notice>}
      {!data && !error && (
        <Card>
          <Loading />
        </Card>
      )}
      {data?.length === 0 && (
        <Card>
          <Empty
            icon={NotebookPen}
            title="No notes yet"
            text="A thought, a list, why you bought that share: write it here."
          />
        </Card>
      )}
      {data && data.length > 5 && (
        <Field label="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
      )}
      {found && data && data.length > 0 && (
        <Card>
          {found.length === 0 ? (
            <Text tone="textMuted" style={{ padding: 18 }}>
              No note has those words.
            </Text>
          ) : (
            found.map((note, i) => {
              const { title, detail } = noteLines(note);
              return (
                <Row
                  key={note.id}
                  first={i === 0}
                  left={<Tile icon={note.pinned ? Pin : note.hasInk ? PenLine : NotebookPen} />}
                  title={title}
                  detail={[shortDay(isoDay(new Date(note.createdAt))), detail]
                    .filter(Boolean)
                    .join(': ')}
                  onPress={() => navigate('Note', { note })}
                />
              );
            })
          )}
        </Card>
      )}
    </FormScreen>
  );
}

/** A new note, or changes to one that exists. */
export function NoteScreen({ route }: StaticScreenProps<Screens['Note']>) {
  const { note } = route.params;
  const { goBack, dispatch } = useNavigation();
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const form = useSave();
  const message = form.message('title', 'body');
  const [saved, setSaved] = useState(false);
  const changed = title !== (note?.title ?? '') || body !== (note?.body ?? '');
  usePreventRemove(changed && !saved, ({ data }) =>
    Alert.alert('Leave without saving?', 'What you wrote here will be lost.', [
      { text: 'Keep writing', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: () => dispatch(data.action) },
    ]),
  );
  // After the line above has let go of the screen.
  useEffect(() => {
    if (saved) goBack();
  }, [saved, goBack]);

  return (
    <FormScreen
      footer={
        <Button
          label="Save note"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              if (note) await api('PATCH', `notes/${note.id}`, { title, body, pinned });
              else await api('POST', 'notes', { title, body });
              feel.done();
              setSaved(true);
            })
          }
        />
      }
    >
      {message && <Notice>{message}</Notice>}
      {note?.hasInk && (
        <Card>
          <Row
            first
            left={<Tile icon={PenLine} />}
            title="Written by hand"
            detail="See the handwriting on the website"
            onPress={() => void Linking.openURL(`${ORIGIN}/notes`)}
          />
        </Card>
      )}
      <Field
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder="Optional"
        maxLength={160}
        error={form.at('title')}
      />
      <Field
        label="Note"
        value={body}
        onChangeText={setBody}
        multiline
        autoFocus={!note}
        textAlignVertical="top"
        style={{ minHeight: 220, paddingTop: 16 }}
        error={form.at('body')}
      />
      {note && (
        <View style={{ gap: 24 }}>
          <Choice
            label="Keep at the top"
            value={pinned ? 'yes' : 'no'}
            options={[
              { value: 'no', label: 'No' },
              { value: 'yes', label: 'Yes', icon: Pin },
            ]}
            onChange={(value) => setPinned(value === 'yes')}
          />
          <DeleteButton what="note" name={noteLines(note).title} path={`notes/${note.id}`} />
        </View>
      )}
    </FormScreen>
  );
}
