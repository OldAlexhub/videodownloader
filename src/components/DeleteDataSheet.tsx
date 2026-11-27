import React, {useRef, useState} from 'react';
import {ActivityIndicator, Modal, Pressable, StyleSheet, Switch, Text, View} from 'react-native';
import {SafeModalScreen, SafeScrollView} from './ScreenContainer';
import {colors, radius, spacing} from '../theme';

interface Props {
  onDelete: (stopCollection: boolean) => Promise<void>;
  onClose: () => void;
  onContactSupport: () => void;
}

export function DeleteDataSheet({onDelete, onClose, onContactSupport}: Props) {
  const [stopCollection, setStopCollection] = useState(true);
  const [pending, setPending] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  const remove = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      await onDelete(stopCollection);
      setDeleted(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Deletion could not be confirmed. Check your connection and try again.');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  return (
    <Modal visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => {if (!inFlight.current) onClose();}}>
      <SafeModalScreen style={styles.screen}>
        <SafeScrollView contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>{deleted ? 'Analytics deleted' : 'Delete my data'}</Text>
          {deleted ? <>
            <Text accessibilityRole="alert" style={styles.copy}>Old Alex Hub confirmed deletion of the server analytics linked to this installation. Pending analytics uploads were cleared.</Text>
            <Text style={styles.copy}>{stopCollection ? 'Analytics sharing and Insights consent are now off. They stay off unless you enable them again in Settings.' : 'Your collection choices are unchanged. New analytics may be collected as you continue using the app.'}</Text>
            <Text style={styles.copy}>Your downloaded files, bookmarks and browser history are still on this device.</Text>
          </> : <>
            <Text style={styles.copy}>Delete the analytics Old Alex Hub stores for this app installation, including any collected activity and download analytics. This happens directly in the app and requires an internet connection.</Text>
            <Text style={styles.copy}>Downloaded files, bookmarks and browser history stay on your device. To remove those too, use the separate local cleanup controls in Settings.</Text>
            <View style={styles.choice}>
              <View style={styles.choiceCopy}>
                <Text style={styles.label}>Stop future analytics collection</Text>
                <Text style={styles.hint}>Turn off analytics sharing and withdraw Insights consent. All app features remain available.</Text>
              </View>
              <Switch accessibilityLabel="Stop future analytics collection" disabled={pending} value={stopCollection} onValueChange={setStopCollection} />
            </View>
            {!stopCollection ? <Text style={styles.copy}>With this option off, your existing collection choices remain in effect and new analytics may be collected after deletion.</Text> : null}
          </>}
          <Text style={styles.hint}>This covers this installation's Old Alex Hub analytics. Older installation references, support emails, advertising-provider data and backups are handled separately as described in the privacy policy. A minimal record prevents deleted analytics from being uploaded again.</Text>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {pending ? <View accessibilityRole="progressbar" style={styles.progress}><ActivityIndicator color={colors.blue700} /><Text style={styles.copy}>Deleting analytics…</Text></View> : null}
          {!deleted ? <Pressable accessibilityRole="button" disabled={pending} onPress={remove} style={[styles.primary, pending && styles.disabled]}><Text style={styles.primaryText}>{error ? 'Retry deletion' : 'Delete my data'}</Text></Pressable> : null}
          <Pressable accessibilityRole="button" disabled={pending} onPress={onClose} style={styles.secondary}><Text style={styles.label}>{deleted ? 'Done' : 'Cancel'}</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={pending} onPress={onContactSupport} style={styles.secondary}><Text style={styles.link}>Contact privacy support</Text></Pressable>
        </SafeScrollView>
      </SafeModalScreen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.surface},
  content: {padding: spacing.lg, gap: spacing.md},
  title: {fontSize: 26, fontWeight: '800', color: colors.ink},
  copy: {fontSize: 15, lineHeight: 23, color: colors.ink},
  hint: {fontSize: 13, lineHeight: 20, color: colors.muted},
  label: {fontSize: 15, fontWeight: '700', color: colors.ink},
  choice: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm},
  choiceCopy: {flex: 1, gap: spacing.xs},
  error: {fontSize: 14, lineHeight: 22, color: colors.danger},
  progress: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  primary: {backgroundColor: colors.danger, borderRadius: radius.md, minHeight: 52, alignItems: 'center', justifyContent: 'center', padding: spacing.sm},
  primaryText: {color: colors.white, fontSize: 16, fontWeight: '700'},
  secondary: {minHeight: 48, alignItems: 'center', justifyContent: 'center', padding: spacing.sm},
  link: {color: colors.blue700, fontSize: 15, fontWeight: '600'},
  disabled: {opacity: 0.5},
});
