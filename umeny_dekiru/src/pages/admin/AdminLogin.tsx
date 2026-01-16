import { useState, useContext, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { auth } from '../../lib/firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Input } from '../../components/ui/Input';
import { Lock, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { AuthContext } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';

export const AdminLogin = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { user, loading: authLoading } = useContext(AuthContext)!;

  useEffect(() => {
    if (!authLoading && user) {
      navigate('/admin', { replace: true });
    }
  }, [user, authLoading, navigate]);

  const handleLogin = useCallback(async () => {
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate('/admin');
    } catch (err: unknown) {
      if (err instanceof Error) {
        toast.error(err.message);
      } else {
        toast.error('E-mail ou senha incorretos');
      }
    } finally {
      setLoading(false);
    }
  }, [email, password, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-primary-50 p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border-2 border-gold p-8 flex flex-col gap-6 items-center">
        <Lock className="text-gold mb-2" size={40} />
        <h1 className="text-3xl font-extrabold text-primary mb-2 tracking-tight text-center">{t('admin.adminLogin')}</h1>
        <div className="w-full flex flex-col gap-3">
          <label className="font-semibold text-primary-900">{t('admin.email')}
            <Input
              type="email"
              placeholder={t('admin.email')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 text-lg"
              autoFocus
            />
          </label>
          <label className="font-semibold text-primary-900">{t('admin.password')}
            <div className="relative mt-1">
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder={t('admin.password')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="text-lg pr-12"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-primary-700 hover:text-gold focus:outline-none"
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </label>
        </div>
        <Button
          className="w-full text-lg py-3 rounded-full font-bold bg-gold text-primary-900 hover:bg-primary hover:text-white transition-all shadow-lg mt-2"
          onClick={handleLogin}
          isLoading={loading}
        >
          {t('admin.submit')}
        </Button>
      </div>
    </div>
  );
}; 