import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { TrendingUp, Building2, CheckCircle, XCircle } from "lucide-react";

interface Bank {
  id: string;
  name: string;
  min_deposit_amount: number;
  max_deposit_amount: number;
  interest_rates: Record<string, number>;
  policies: string;
  has_account?: boolean;
}

const CompareRates = () => {
  const navigate = useNavigate();
  const [banks, setBanks] = useState<Bank[]>([]);
  const [userBankAccounts, setUserBankAccounts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    checkUser();
    fetchBanks();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    setUser(session?.user || null);
    if (session?.user) {
      fetchUserBankAccounts();
    }
  };

  const fetchUserBankAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from("user_bank_accounts")
        .select("bank_id");

      if (error) throw error;
      setUserBankAccounts(data?.map(acc => acc.bank_id) || []);
    } catch (error: any) {
      console.error("Error fetching user bank accounts:", error);
    }
  };

  const fetchBanks = async () => {
    try {
      const { data, error } = await supabase
        .from("banks")
        .select("*")
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      
      const banksWithTypedRates = (data || []).map(bank => ({
        ...bank,
        interest_rates: bank.interest_rates as unknown as Record<string, number>
      }));
      
      setBanks(banksWithTypedRates);
    } catch (error: any) {
      toast.error(error.message || "Failed to fetch banks");
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const handleOpenFD = (bankId: string) => {
    if (!user) {
      toast.error("Please login to open an FD");
      navigate("/login");
      return;
    }

    if (!userBankAccounts.includes(bankId)) {
      toast.error("You need to have an account with this bank first. Visit the bank to verify your identity.");
      return;
    }

    navigate(`/open-fd?bank=${bankId}`);
  };

  const tenures = ["3", "6", "12", "24", "36", "60"];

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2">Compare Interest Rates</h1>
          <p className="text-muted-foreground">
            Find the best FD rates across banks and maximize your returns
          </p>
        </div>

        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Loading banks...</div>
        ) : banks.length === 0 ? (
          <Card className="shadow-card">
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No banks available at the moment</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {banks.map((bank) => {
              const hasAccount = userBankAccounts.includes(bank.id);
              return (
                <Card key={bank.id} className="shadow-card hover:shadow-hover transition-smooth">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-gradient-primary rounded-lg flex items-center justify-center">
                          <Building2 className="h-6 w-6 text-primary-foreground" />
                        </div>
                        <div>
                          <CardTitle className="text-2xl">{bank.name}</CardTitle>
                          <div className="flex items-center gap-2 mt-1">
                            {hasAccount ? (
                              <Badge className="bg-success text-success-foreground">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Account Connected
                              </Badge>
                            ) : (
                              <Badge variant="outline">
                                <XCircle className="h-3 w-3 mr-1" />
                                No Account
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button
                        onClick={() => handleOpenFD(bank.id)}
                        disabled={!hasAccount}
                      >
                        {hasAccount ? "Open FD" : "Account Required"}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div>
                        <p className="text-sm text-muted-foreground">Minimum Deposit</p>
                        <p className="text-lg font-semibold">{formatCurrency(bank.min_deposit_amount)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Maximum Deposit</p>
                        <p className="text-lg font-semibold">{formatCurrency(bank.max_deposit_amount)}</p>
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 bg-muted/30">
                      <div className="flex items-center gap-2 mb-3">
                        <TrendingUp className="h-4 w-4 text-success" />
                        <h4 className="font-semibold">Interest Rates by Tenure</h4>
                      </div>
                      <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
                        {tenures.map((tenure) => (
                          <div key={tenure} className="text-center">
                            <p className="text-sm text-muted-foreground mb-1">
                              {tenure} months
                            </p>
                            <p className="text-xl font-bold text-success">
                              {bank.interest_rates[tenure] || "N/A"}%
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {bank.policies && (
                      <div className="mt-4 p-3 bg-muted/50 rounded-lg">
                        <p className="text-sm text-muted-foreground">{bank.policies}</p>
                      </div>
                    )}

                    {!hasAccount && (
                      <div className="mt-4 p-4 bg-warning/10 border border-warning rounded-lg">
                        <p className="text-sm text-warning-foreground">
                          <strong>Note:</strong> You need to visit the bank physically to verify your identity and open an account before you can create FDs online.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CompareRates;
