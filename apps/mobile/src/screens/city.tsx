import { useState } from 'react';
import { Linking } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { api, type Weather } from '../api';
import { feel } from '../motion';
import { rememberCity, useCity } from '../weather';
import { Button, Field, FormScreen, Notice, Text, useSave } from '../ui';

/** Where the weather on Today is for. Kept on this phone. */
export function CityScreen() {
  const { goBack } = useNavigation();
  const city = useCity();
  const [typed, setTyped] = useState(city ?? '');
  const form = useSave();
  const [missing, setMissing] = useState(false);
  return (
    <FormScreen
      footer={
        <Button
          label="Save"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              const name = typed.trim();
              const { weather } = await api<{ weather: Weather | null }>(
                'GET',
                `weather${name ? `?city=${encodeURIComponent(name)}` : ''}`,
              );
              setMissing(name !== '' && !weather);
              if (name && !weather) return;
              await rememberCity(name);
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {form.message() && <Notice>{form.message()}</Notice>}
      <Field
        label="Your city"
        value={typed}
        onChangeText={setTyped}
        placeholder="Hyderabad"
        autoCapitalize="words"
        maxLength={80}
        autoFocus
        error={missing ? 'No weather found for that name. Check the spelling.' : undefined}
        hint="Leave it empty to go by your internet connection, which can be off by a city or two."
      />
      <Text
        size="small"
        tone="accentBrand"
        weight="medium"
        accessibilityRole="link"
        onPress={() => void Linking.openURL('https://open-meteo.com/')}
      >
        Weather data by Open-Meteo.com
      </Text>
    </FormScreen>
  );
}
