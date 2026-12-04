import { router } from 'expo-router';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import { AccountForm } from '../../AccountForm';
import { useTr } from '../../store';
import { C, F } from '../../theme';
import { Page, Sky } from '../../ui';

/**
 * Sign-up in onboarding. Accounts live on the local server (cloud.ts); a guest keeps everything on the phone.
 * Signing in to an account that already finished onboarding restores it and skips straight to the app
 * (the root layout switches as soon as `awakened` comes back).
 */
export default function Account() {
  const tr = useTr();
  const next = (restored: boolean) => { if (!restored) router.replace('/onboarding/awaken'); };
  return (
    <Sky night>
      <Page tabs={false}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 14, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
            <Text style={[F.h1, { color: C.white, textAlign: 'center' }]}>{tr('旅人，你好', 'Hello, traveller')}</Text>
            <Text style={[F.body, { color: '#D6DAFF', textAlign: 'center' }]}>
              {tr('留下你的名字，火花醒来时会第一个记住它。', 'Leave your name. The spark will remember it first when it wakes.')}
            </Text>
            <AccountForm onDone={next} onGuest={() => next(false)} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Page>
    </Sky>
  );
}
