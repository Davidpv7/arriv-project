import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Chip, ChoiceList, Input, Text, type ChoiceOption } from '@/components/ds';
import { space } from '@/theme/tokens';

import type { Visibility, VisaStatus } from '../schemas';

const STAGES: VisaStatus[] = ['granted', 'applied', 'planning'];

export function useVisibilityOptions(): ChoiceOption<Visibility>[] {
  const { t } = useTranslation();
  return [
    {
      value: 'public',
      label: t('visibility.public'),
      description: t('visibility.publicDesc'),
      icon: 'globe',
    },
    {
      value: 'connections',
      label: t('visibility.connections'),
      description: t('visibility.connectionsDesc'),
      icon: 'communities',
    },
    {
      value: 'private',
      label: t('visibility.private'),
      description: t('visibility.privateDesc'),
      icon: 'lock',
    },
  ];
}

export type VisaFieldsProps = {
  subclass: string;
  label: string;
  status: VisaStatus;
  visibility: Visibility;
  onChange: (patch: {
    subclass?: string;
    label?: string;
    status?: VisaStatus;
    visibility?: Visibility;
  }) => void;
  subclassError?: string;
  labelError?: string;
};

/**
 * Where you are with the visa (have it, applied, planning to apply), its subclass or a
 * free-text label, plus who can see it. Never asks for expiry.
 */
export function VisaFields({
  subclass,
  label,
  status,
  visibility,
  onChange,
  subclassError,
  labelError,
}: VisaFieldsProps) {
  const { t } = useTranslation();
  const options = useVisibilityOptions();
  return (
    <View style={styles.wrap}>
      <View style={styles.visibility}>
        <Text variant="label" color="muted">
          {t('onboarding.visa.stage')}
        </Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {STAGES.map((s) => (
            <Chip
              key={s}
              label={t(`onboarding.visa.stages.${s}`)}
              selected={status === s}
              onPress={() => onChange({ status: s })}
            />
          ))}
        </View>
      </View>
      <Input
        label={t('onboarding.visa.subclass')}
        value={subclass}
        onChangeText={(v) => onChange({ subclass: v.replace(/\D/g, '').slice(0, 3) })}
        placeholder={t('onboarding.visa.subclassPlaceholder')}
        hint={t('onboarding.visa.subclassHint')}
        error={subclassError}
        keyboardType="number-pad"
        maxLength={3}
      />
      <Input
        label={t('onboarding.visa.label')}
        value={label}
        onChangeText={(v) => onChange({ label: v })}
        placeholder={t('onboarding.visa.labelPlaceholder')}
        error={labelError}
        maxLength={60}
      />
      <View style={styles.visibility}>
        <Text variant="label" color="muted">
          {t('onboarding.visa.visibility')}
        </Text>
        <ChoiceList
          options={options}
          value={visibility}
          onChange={(v) => onChange({ visibility: v })}
          accessibilityLabel={t('onboarding.visa.visibility')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[4] },
  visibility: { gap: space[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
