import React from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Moon, Sun } from 'lucide-react';

interface SettingsPageProps {
    theme: 'light' | 'dark';
    toggleTheme: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ theme, toggleTheme }) => {
    const { t, i18n } = useTranslation();

    const changeLanguage = (value: string) => {
        i18n.changeLanguage(value);
    };

    return (
        <div className="flex-1 flex flex-col gap-8 p-8 max-w-2xl mx-auto w-full">
            <div>
                <h1 className="text-3xl font-bold mb-2">{t('settings')}</h1>
                <p className="text-muted-foreground">{t('generalSettings')}</p>
            </div>

            <div className="flex flex-col gap-6 bg-card border rounded-lg p-6">
                {/* Appearance Section */}
                <div className="flex flex-col gap-4">
                    <h2 className="text-lg font-semibold border-b pb-2">{t('appearance')}</h2>

                    <div className="flex items-center justify-between">
                        <div className="flex flex-col gap-1">
                            <Label htmlFor="theme-mode" className="text-base">{t('theme')}</Label>
                            <span className="text-sm text-muted-foreground">
                                {theme === 'light' ? t('light') : t('dark')}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Sun className="h-4 w-4 text-muted-foreground" />
                            <Switch
                                id="theme-mode"
                                checked={theme === 'dark'}
                                onCheckedChange={toggleTheme}
                            />
                            <Moon className="h-4 w-4 text-muted-foreground" />
                        </div>
                    </div>
                </div>

                {/* Language Section */}
                <div className="flex flex-col gap-4">
                    <h2 className="text-lg font-semibold border-b pb-2">{t('language')}</h2>

                    <div className="flex items-center justify-between">
                        <div className="flex flex-col gap-1">
                            <Label className="text-base">{t('language')}</Label>
                            <span className="text-sm text-muted-foreground">
                                {i18n.language === 'it' ? 'Italiano' : 'English'}
                            </span>
                        </div>
                        <Select value={i18n.language} onValueChange={changeLanguage}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder={t('language')}>
                                    {i18n.language === 'it' ? 'Italiano' : 'English'}
                                </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="en">English</SelectItem>
                                <SelectItem value="it">Italiano</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </div>
        </div>
    );
};
