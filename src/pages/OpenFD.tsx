import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, Building2 } from "lucide-react";

interface Bank {
  id: string;
  name: string;
  min_deposit_amount: number;
  max_deposit_amount: number;
  interest_rates: Record<string, number>;
}

const OpenFD = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const bankIdParam = searchParams.get("bank");

  const [banks, setBanks] = useState<Bank[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>(bankIdParam || "");
  const [depositAmount, setDepositAmount] = useState<string>("");
  const [tenure, setTenure] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [user, setUser] = useState<any>(null);

  const tenures = ["3", "6", "12", "24", "36", "60"];

  useEffect(() => {
    checkUser();
    fetchBanks();
  }, []);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/login");
      return;
    }
    setUser(session.user);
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

  const selectedBank = banks.find(b => b.id === selectedBankId);
  const interestRate = selectedBank && tenure ? (selectedBank.interest_rates[tenure] || 0) : 0;
  const depositAmountNum = parseFloat(depositAmount) || 0;
  const tenureNum = parseInt(tenure) || 0;
  
  // Calculate maturity amount: A = P(1 + r*t/100) for simple interest
  // For compound interest: A = P(1 + r/100)^(t/12) for monthly compounding
  const maturityAmount = depositAmountNum && tenureNum && interestRate
    ? depositAmountNum * Math.pow(1 + interestRate / 100, tenureNum / 12)
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedBankId || !depositAmount || !tenure) {
      toast.error("Please fill in all fields");
      return;
    }

    if (!selectedBank) {
      toast.error("Invalid bank selected");
      return;
    }

    const amount = parseFloat(depositAmount);
    if (amount < selectedBank.min_deposit_amount || amount > selectedBank.max_deposit_amount) {
      toast.error(
        `Deposit amount must be between ${selectedBank.min_deposit_amount} and ${selectedBank.max_deposit_amount}`
      );
      return;
    }

    setSubmitting(true);

    try {
      const maturityDate = new Date();
      maturityDate.setMonth(maturityDate.getMonth() + parseInt(tenure));

      const { data, error } = await supabase
        .from("fixed_deposits")
        .insert({
          user_id: user.id,
          bank_id: selectedBankId,
          deposit_amount: amount,
          tenure_months: parseInt(tenure),
          interest_rate: interestRate,
          maturity_date: maturityDate.toISOString(),
          maturity_amount: Math.round(maturityAmount * 100) / 100,
          status: "active",
          fd_number: `FD-${Date.now()}`,
        })
        .select();

      if (error) throw error;

      toast.success("Fixed Deposit created successfully!");
      navigate("/dashboard");
    } catch (error: any) {
      toast.error(error.message || "Failed to create FD");
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <Button
          variant="ghost"
          onClick={() => navigate("/dashboard")}
          className="mb-6"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>

        <div className="grid md:grid-cols-3 gap-8">
          {/* Form Section */}
          <div className="md:col-span-2">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Open a Fixed Deposit</CardTitle>
                <CardDescription>
                  Create a new FD account and start earning interest
                </CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8 text-muted-foreground">Loading banks...</div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Bank Selection */}
                    <div className="space-y-2">
                      <Label htmlFor="bank">Select Bank *</Label>
                      <Select value={selectedBankId} onValueChange={setSelectedBankId}>
                        <SelectTrigger id="bank">
                          <SelectValue placeholder="Choose a bank" />
                        </SelectTrigger>
                        <SelectContent>
                          {banks.map((bank) => (
                            <SelectItem key={bank.id} value={bank.id}>
                              <div className="flex items-center gap-2">
                                <Building2 className="h-4 w-4" />
                                {bank.name}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Deposit Amount */}
                    <div className="space-y-2">
                      <Label htmlFor="amount">Deposit Amount (₹) *</Label>
                      <Input
                        id="amount"
                        type="number"
                        placeholder="Enter amount"
                        value={depositAmount}
                        onChange={(e) => setDepositAmount(e.target.value)}
                        min="0"
                        step="1"
                      />
                      {selectedBank && (
                        <p className="text-xs text-muted-foreground">
                          Min: {formatCurrency(selectedBank.min_deposit_amount)} | Max: {formatCurrency(selectedBank.max_deposit_amount)}
                        </p>
                      )}
                    </div>

                    {/* Tenure */}
                    <div className="space-y-2">
                      <Label htmlFor="tenure">Tenure (Months) *</Label>
                      <Select value={tenure} onValueChange={setTenure}>
                        <SelectTrigger id="tenure">
                          <SelectValue placeholder="Select tenure" />
                        </SelectTrigger>
                        <SelectContent>
                          {tenures.map((t) => (
                            <SelectItem key={t} value={t}>
                              {t} months
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Interest Rate Display */}
                    {selectedBank && tenure && (
                      <div className="p-4 bg-muted/50 rounded-lg border">
                        <p className="text-sm text-muted-foreground mb-1">Interest Rate</p>
                        <p className="text-2xl font-bold text-success">{interestRate}% p.a.</p>
                      </div>
                    )}

                    <Button
                      type="submit"
                      size="lg"
                      className="w-full"
                      disabled={submitting || !selectedBankId || !depositAmount || !tenure}
                    >
                      {submitting ? "Creating FD..." : "Create Fixed Deposit"}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Summary Section */}
          {selectedBank && depositAmount && tenure && (
            <div className="md:col-span-1">
              <Card className="shadow-card sticky top-8">
                <CardHeader>
                  <CardTitle className="text-lg">FD Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Bank</p>
                    <p className="font-semibold">{selectedBank.name}</p>
                  </div>

                  <div className="border-t pt-4">
                    <p className="text-sm text-muted-foreground">Principal Amount</p>
                    <p className="text-lg font-semibold">{formatCurrency(depositAmountNum)}</p>
                  </div>

                  <div>
                    <p className="text-sm text-muted-foreground">Tenure</p>
                    <p className="font-semibold">{tenure} months</p>
                  </div>

                  <div>
                    <p className="text-sm text-muted-foreground">Interest Rate</p>
                    <p className="font-semibold">{interestRate}% per annum</p>
                  </div>

                  <div className="border-t pt-4">
                    <p className="text-sm text-muted-foreground">Interest Earned</p>
                    <p className="text-lg font-semibold text-success">
                      {formatCurrency(maturityAmount - depositAmountNum)}
                    </p>
                  </div>

                  <div className="bg-success/10 border border-success rounded-lg p-4">
                    <p className="text-sm text-muted-foreground mb-1">Maturity Amount</p>
                    <p className="text-2xl font-bold text-success">
                      {formatCurrency(maturityAmount)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OpenFD;
