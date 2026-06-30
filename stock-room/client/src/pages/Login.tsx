import React, { useState } from 'react';
import { useAppContext } from '../hooks/AppContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export const Login = () => {
  const { login } = useAppContext();
  
  const [selectedRole, setSelectedRole] = useState<'Store Keeper' | 'Head Chef' | 'F&B Manager' | 'Purchase Manager' | null>(null);
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const roles = [
    {
      id: 'Store Keeper',
      name: 'Kavitha',
      title: 'Store Keeper',
      desc: 'Manages incoming stock deliveries, damage logs, issue lists, and inventory counts on the loading dock.',
      icon: '🚚',
      color: 'hover:border-blue-500',
      defaultId: 'store_keeper'
    },
    {
      id: 'Head Chef',
      name: 'Ramesh',
      title: 'Head Chef',
      desc: 'Controls kitchen production, designs recipes, cooks dishes, checks stock, and flags low-stock material needs.',
      icon: '👨‍🍳',
      color: 'hover:border-emerald-500',
      defaultId: 'head_chef'
    },
    {
      id: 'F&B Manager',
      name: 'Arjun',
      title: 'F&B Manager',
      desc: 'Reviews operational leakage, food cost percentages, approves needs requests, and explains monthly reconciliations.',
      icon: '💼',
      color: 'hover:border-sky-500',
      defaultId: 'fb_manager'
    },
    {
      id: 'Purchase Manager',
      name: 'Meena',
      title: 'Purchase Manager',
      desc: 'Oversees chain procurement, checks cross-property stock, consolidates multi-property purchase orders, and exports vendor PDFs.',
      icon: '📊',
      color: 'hover:border-indigo-500',
      defaultId: 'purchase_manager'
    }
  ] as const;

  const activeRoleData = roles.find(r => r.id === selectedRole);

  const handleSelectRole = (roleId: any) => {
    setSelectedRole(roleId);
    const roleData = roles.find(r => r.id === roleId);
    setUserId(roleData ? roleData.defaultId : '');
    setPassword('');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole || !userId || !password) return;

    setLoading(true);
    const success = await login(selectedRole, userId, password);
    setLoading(false);
    
    if (success) {
      // Clear fields
      setUserId('');
      setPassword('');
      setSelectedRole(null);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full space-y-8">
        
        {/* Header Title */}
        <div className="text-center">
          <span className="text-4xl">📦</span>
          <h2 className="mt-4 text-3xl font-extrabold text-slate-800 tracking-tight">
            Welcome to StockRoom ERP
          </h2>
          <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
            Hotel Raw Material Management system. Please select your role to proceed.
          </p>
        </div>

        {!selectedRole ? (
          /* Role Selection Cards Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
            {roles.map((r) => (
              <Card 
                key={r.id} 
                className={`cursor-pointer transition-all duration-300 border-2 border-slate-100 ${r.color} transform hover:-translate-y-1`}
                onClick={() => handleSelectRole(r.id)}
              >
                <CardHeader className="flex flex-row items-center justify-between pb-2 bg-slate-50/50">
                  <div>
                    <CardTitle className="text-lg font-bold text-slate-800">{r.title}</CardTitle>
                    <CardDescription className="text-xs text-brand-600 font-semibold">{r.name}</CardDescription>
                  </div>
                  <span className="text-3xl">{r.icon}</span>
                </CardHeader>
                <CardContent className="pt-4">
                  <p className="text-sm text-slate-500 leading-relaxed">{r.desc}</p>
                  <Button 
                    variant="outline" 
                    className="w-full mt-5 font-bold border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    Select {r.title}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          /* Credentials Login Form */
          <div className="max-w-md mx-auto mt-8">
            <Card className="border-2 border-slate-200 shadow-md">
              <CardHeader className="bg-slate-50/50 border-b pb-4">
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle className="text-xl font-extrabold text-slate-800">
                      {activeRoleData?.title} Login
                    </CardTitle>
                    <CardDescription className="text-xs text-slate-400 font-medium">
                      Enter credentials for {activeRoleData?.name}
                    </CardDescription>
                  </div>
                  <span className="text-4xl">{activeRoleData?.icon}</span>
                </div>
              </CardHeader>
              
              <CardContent className="pt-6">
                <form onSubmit={handleFormSubmit} className="space-y-4">
                  <Input 
                    label="User ID"
                    type="text"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    required
                    disabled={loading}
                    placeholder="e.g. store_keeper"
                  />

                  <Input 
                    label="Password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={loading}
                    placeholder="••••••••"
                  />

                  <div className="flex flex-col gap-2 pt-2">
                    <Button 
                      type="submit" 
                      variant="primary" 
                      disabled={loading}
                      className="w-full font-bold"
                    >
                      {loading ? 'Authenticating...' : 'Sign In'}
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline" 
                      disabled={loading}
                      onClick={() => setSelectedRole(null)}
                      className="w-full border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
                    >
                      Back to Roles
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default Login;
